import { CARAVAN, AI, type AiCharacter, CAMERA, CAMPAIGN, DEFENCE, FIELDS, GATE, MAP, POINTS, REIGN, ROADS, TOWN, WALLS } from '../config.ts';
import { streetYaw } from '../sim/streets.ts';
import { FixedLoop } from '../core/loop.ts';
import { BenchRecorder, formatBench } from '../render/benchRecorder.ts';
import { freeGateCells, wallCellsFor, cmdAttackBuilding, cmdBombard, cmdAttackRegiment, cmdBuild, cmdBuildGate, cmdBuildRoad, cmdBuildWall, cmdBuildWay, cmdDemolish, cmdRebuild, cmdTrade, cmdTurnSite, cmdGarrison, cmdHalt, cmdMerge, cmdPace, cmdClearQueue, cmdMoveFormation, cmdMoveGroup, cmdQueue, captureFormation, type FormationPlace, formationSpots, groupLineSpots, dragFacing, cmdKindPriority, cmdOrder, cmdOrderRegiments, orderedGoodsFor, cmdPriority, cmdRearm, cmdRecruit, cmdReinforce, cmdTogglePaused, cmdUpgradeTransport, cmdFireAtWill, cmdFormation, cmdRanks, cmdStance, cmdUngarrison, cmdUpgrade, cmdUpgradeKeep, roadCost, wallCost, wayCost, cmdMakeGeneral } from '../sim/commands.ts';
import type { GameEvent } from '../sim/events.ts';
import { angleDelta, type Formation, frontageM, isEngaged, type Regiment, type Stance } from '../sim/regiment.ts';
import { cellX, cellZ, gateCells, isBuiltOn, roadCells, wallCellAt } from '../sim/nav.ts';
import { type RoadEnd, snapRoadEnd, wayCells } from '../sim/roadPlan.ts';
import { checkSite, mayLayRoadAt, nearestOwnBuildingM, reachOf, yawToKeep } from '../sim/placement.ts';
import { cliffKind, DEPOSITS, forestCoverAt, facingToEnemy, heightAtM, isWater, rallyX, rallyZ, SIDES, townX, townZ } from '../sim/terrain.ts';
import { type BuildingKind, type CommandResult, COMPUTER, type Difficulty, NOWHERE, PLAYER, RESOURCE_IDS, type ResourceId, type Side, type UnitKind } from '../sim/types.ts';
import { type CampaignSetup, type CampaignState, canPayTribute, payTribute, playerArmy, settlement } from '../sim/campaign.ts';
import { strengthOf, type WeatherChoice } from '../sim/weather.ts';
import type { Reign } from '../sim/points.ts';
import { createWorld, findRegiment, type GameMode, type Goal, stepWorld, type World } from '../sim/world.ts';
import { cmdDropGear, cmdMakeGear, cmdManWall, cmdStorm, mayCarry } from '../sim/siege.ts';
import { workState } from '../sim/economy.ts';
import { type BattleSetup, battleMen, type BattleState, cmdBeginBattle, deployMiddle } from '../sim/battle.ts';
import { CpuTimer } from '../render/perf.ts';
import { Hud } from '../ui/hud.ts';
import type { Sound } from '../ui/sound.ts';
import { T } from '../ui/strings.ts';
import type { Action } from './bindings.ts';
import { Controls, type ControlTarget } from './controls.ts';
import { groundHit, type Ray } from './picking.ts';
import { RtsCamera } from './rtsCamera.ts';
import { type GroundTiles, TILE_KIND_DOOR, TILE_KIND_FOOTPRINT } from '../render/markers.ts';
import type { KeptView } from '../ui/recovery.ts';
import type { Ghost, WorldView } from './worldView.ts';

// One game from first step to the fall of a keep: owns the world, the camera,
// the selection and the loop; turns the player's gestures into the commands of
// sim/commands.ts and the world's events into sound and messages.

export interface GameOptions {
  seed: number;
  difficulty: Difficulty;
  /** The kind of game and (skirmish) the computer's character. */
  mode?: GameMode;
  character?: AiCharacter;
  /** The campaign's mission and what it starts from (mode 'campaign'). */
  campaign?: CampaignSetup;
  /** The two armies (mode 'battle'). */
  battle?: BattleSetup;
  /** The age a skirmish begins in (1–3). */
  startAge?: number;
  /** What a skirmish is played for (world.ts). */
  goal?: Goal;
  weather?: WeatherChoice;
  happenings?: boolean;
  /** Lets the frame governor trade resolution for frame rate. Off for measurements. */
  governor: boolean;
  edgeScroll: boolean;
}

/** The arrow on the ground out of a building being placed (the way its door faces): shaft, head bars, width (m). */
const ARROW_SHAFT_M = 4;
const ARROW_HEAD_M = 2.6;
const ARROW_WIDTH_M = 0.8;

/** The way in the road's preview is not looked for again for so many times as long as the last search took. */
const WAY_REST = 5;

/** What the player is placing on the map: a building (turned by `turns` eighths of a circle from facing the keep), or a road from a point. */
type Tool = { kind: 'build'; building: BuildingKind; turns: number } | { kind: 'road' | 'wall'; fromX: number; fromZ: number; started: boolean; from?: RoadEnd } | { kind: 'gate'; turns: number };

/** Least seconds between two "enemy at the town" warnings. */
const WARNING_GAP_S = 45;
/** An enemy regiment this close to one of the player's buildings is a raid; told at most this often. */
const RAID_RADIUS_M = 30;
const RAID_GAP_S = 40;
/** A workshop's yard full this long raises an alarm (and again after three times as long). */
const YARD_FULL_ALARM_S = 60;
/** The benchmark's views, and how long each is settled and measured (seconds). */
const BENCH_SPOTS = ['town', 'rally', 'field', 'close', 'enemy', 'overview'] as const;
const BENCH_SETTLE_S = 1;
const BENCH_MEASURE_S = 5;
const BENCH_MIN_FRAMES = 5;

export class Game implements ControlTarget {
  /** The game being played; replaced whole when a saved game is loaded. */
  world: World;
  readonly camera: RtsCamera;
  readonly loop: FixedLoop;
  readonly hud: Hud;
  private readonly controls: Controls;
  private readonly selected = new Set<number>();
  /** The selected building's plot, KEEP for the keep, NOWHERE for none. */
  private selectedPlot: number = NOWHERE;
  private tool: Tool | null = null;
  private readonly ghost: Ghost = { kind: 'house', x: 0, z: 0, yawRad: 0, allowed: false };
  /**
   * On a touch screen a tap does not build: it marks the spot, and the building waits there (turnable) for Yes or
   * No on the panel over it. Kept with the tool it was marked for, so another tool forgets it.
   */
  private pending: { tool: Tool; x: number; z: number } | null = null;
  private readonly confirmAt = { x: 0, y: 0 };
  private readonly confirmEdge = { x: 0, y: 0 };
  /** A right-button drag laying out the selected regiments' line, in screen points; null when there is none. */
  private facingDrag: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private readonly spotScratch: number[] = [];
  /** Kept formations of several regiments, by group number (Ctrl and a digit keeps one). */
  private readonly formations = new Map<number, FormationPlace[]>();
  private readonly tiles: GroundTiles = { values: [], count: 0, allowed: true };
  private readonly cursor = { x: 0, y: 0 };
  private readonly roadScratch: number[] = [];
  private hint = '';
  private hoverAgeS = 0;
  private readonly ray: Ray = { ox: 0, oy: 0, oz: 0, dx: 0, dy: -1, dz: 0 };
  private readonly hit = { x: 0, z: 0 };
  private readonly screen = { x: 0, y: 0 };
  private readonly corners: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
  private readonly timer = new CpuTimer();
  private lastWarningS = -WARNING_GAP_S;
  private fps = 60;
  private framesDrawn = 0;
  /** A benchmark under way: the recorder of the spot being measured (null otherwise), and the sim time this frame. */
  private bench: BenchRecorder | null = null;
  private simMsThisFrame = 0;
  /** Called once when a keep falls. */
  onEnd: ((winner: Side) => void) | null = null;
  /** Called when the player asks for the menu (Esc with nothing selected, or the button). */
  onMenu: (() => void) | null = null;

  constructor(
    private readonly view: WorldView,
    hudRoot: HTMLElement,
    private readonly sound: Sound,
    options: GameOptions,
  ) {
    this.world = createWorld({ seed: options.seed, difficulty: options.difficulty, computerPlays: true, mode: options.mode ?? 'skirmish', character: options.character ?? 'balanced', campaign: options.campaign, battle: options.battle, startAge: options.startAge, goal: options.goal, weather: options.weather, happenings: options.happenings });
    if (this.world.mode === 'tutorial') {
      // Enough in the keep to follow every step without waiting on the economy.
      const stock = this.world.towns[PLAYER].stock;
      stock.gold += 800;
      stock.wood += 250;
      stock.stone += 150;
      stock.bread += 100;
    }
    // Start over the player's town, looking towards the enemy (north-east).
    this.camera = new RtsCamera(townX(PLAYER) + 18, townZ(PLAYER) - 18, Math.PI / 4);
    if (this.world.battle) {
      // Over the player's army, the enemy across the field ahead.
      const [x, z] = deployMiddle(PLAYER);
      this.place(x, z, 85, Math.PI - facingToEnemy(PLAYER));
      this.camera.snap();
    }
    this.hud = new Hud(hudRoot, {
      pickBuilding: (kind) => this.pickTool({ kind: 'build', building: kind, turns: 0 }),
      pickRoad: () => this.pickTool({ kind: 'road', fromX: 0, fromZ: 0, started: false }),
      pickWall: () => this.pickTool({ kind: 'wall', fromX: 0, fromZ: 0, started: false }),
      pickGate: () => this.pickTool({ kind: 'gate', turns: 0 }),
      confirmBuild: () => this.confirmBuild(),
      cancelBuild: () => {
        this.pending = null;
        this.tool = null;
        this.setHint(this.idleHint());
        this.sound.play('click');
      },
      turnBuild: () => {
        this.turnTool();
        this.sound.play('click');
      },
      ungarrison: (plot) => this.report(cmdUngarrison(this.world, PLAYER, plot)),
      rotateCamera: (direction) => this.camera.rotate(direction * CAMERA.rotateStepRad),
      upgrade: (plot) => this.report(cmdUpgrade(this.world, PLAYER, plot)),
      turnSite: (plot) => this.report(cmdTurnSite(this.world, PLAYER, plot, this.gridOn ? 2 : 1)),
      upgradeKeep: () => this.report(cmdUpgradeKeep(this.world, PLAYER)),
      setFormation: (what, value) => {
        if (what === 'pace') {
          this.setPace(value === '1');
          return;
        }
        // Every selected regiment that can; a word only when none of them could.
        let any = false;
        let last: CommandResult = 'notThisUnit';
        for (const id of this.selected) {
          const result =
            what === 'ranks'
              ? cmdRanks(this.world, id, Number(value))
              : what === 'formation'
                ? cmdFormation(this.world, id, value as Formation)
                : what === 'stance'
                  ? cmdStance(this.world, id, value as Stance)
                  : cmdFireAtWill(this.world, id, value === '1');
          if (result === 'ok') any = true;
          else last = result;
        }
        if (any) this.sound.play('click');
        else this.report(last);
      },
      demolish: (plot) => this.report(cmdDemolish(this.world, PLAYER, plot)),
      rebuild: (plot) => this.report(cmdRebuild(this.world, PLAYER, plot)),
      trade: (good, buying) => this.report(cmdTrade(this.world, PLAYER, good, buying)),
      togglePaused: (plot) => this.report(cmdTogglePaused(this.world, PLAYER, plot)),
      recruit: (kind) => this.report(cmdRecruit(this.world, PLAYER, kind)),
      rearm: (id, kind) => this.report(cmdRearm(this.world, id, kind)),
      makeGeneral: (id) => this.report(cmdMakeGeneral(this.world, id)),
      reinforce: (id) => this.report(cmdReinforce(this.world, id)),
      upgradeTransport: () => this.report(cmdUpgradeTransport(this.world, PLAYER)),
      setPriority: (good, priority) => this.report(cmdPriority(this.world, PLAYER, good, priority)),
      setKindPriority: (kind, priority) => this.report(cmdKindPriority(this.world, PLAYER, kind, priority)),
      setOrder: (good, amount) => this.report(cmdOrder(this.world, PLAYER, good, amount)),
      toggleGrid: () => this.toggleGrid(),
      togglePause: () => this.togglePause(),
      orderRegiments: (kind, count) => {
        const result = cmdOrderRegiments(this.world, PLAYER, kind, count);
        this.report(result);
        if (result !== 'ok') return;
        // What is now on order, so the player sees the order go in.
        const orders = this.world.towns[PLAYER].orders;
        const goods = orderedGoodsFor(kind);
        const list = RESOURCE_IDS.filter((id) => (goods[id] ?? 0) > 0)
          .map((id) => `${T.resources[id].toLowerCase()} ${orders[id] ?? 0}`)
          .join(', ');
        this.hud.toast(`${T.ordered}: ${list}`, 'good');
      },
      selectPlot: (plot) => {
        const b = this.world.towns[PLAYER].plots[plot];
        if (!b) return;
        this.selected.clear();
        this.selectedPlot = plot;
        this.camera.jumpTo(b.x, b.z);
        this.sound.play('click');
      },
      halt: () => this.haltSelected(),
      haltRegiment: (id) => {
        this.report(cmdHalt(this.world, id));
        this.sound.play('click');
      },
      runMode: () => this.runMode,
      payTribute: () => {
        const c = this.world.campaign;
        if (c) this.report(payTribute(this.world, c));
      },
      gear: (gear) => {
        let result: CommandResult = 'notThisUnit';
        for (const id of this.selected) {
          const r = findRegiment(this.world, id);
          if (!r || !mayCarry(r)) continue;
          const one = gear ? (r.gear === gear || r.gearMaking ? null : cmdMakeGear(this.world, id, gear)) : cmdDropGear(this.world, id);
          if (one && result !== 'ok') result = one;
        }
        this.report(result);
      },
      beginBattle: () => {
        this.report(cmdBeginBattle(this.world));
        this.loop.paused = false;
      },
      merge: (kind) => this.mergeSelected(kind),
      selectAll: () => this.selectAll(),
      selectRegiment: (id, additive) => this.selectRegiment(id, additive),
      findRegiment: (id) => {
        const r = findRegiment(this.world, id);
        if (!r) return;
        this.selectRegiment(id, false);
        this.camera.jumpTo(r.centreX, r.centreZ);
      },
      unselectRegiment: (id) => this.unselectRegiment(id),
      unselectAll: () => this.unselectAll(),
      orderRegiment: (id) => this.attackRegiment(id),
      setSpeed: (speed) => {
        this.loop.speed = speed;
      },
      openMenu: () => this.onMenu?.(),
      jump: (x, z) => this.camera.jumpTo(x, z),
    });
    this.controls = new Controls(view.stage.canvas, this.camera, this);
    this.controls.edgeScroll = options.edgeScroll;
    try {
      // On unless the player switched it off.
      this.gridOn = localStorage.getItem('marchland.grid') !== '0';
    } catch {
      this.gridOn = true;
    }
    this.hud.gridOn = this.gridOn;
    this.setHint(this.idleHint());
    this.loop = new FixedLoop({ step: (dt) => this.step(dt), render: (frameSeconds) => this.render(frameSeconds) });
    view.stage.governor.enabled = options.governor;
    // Safari does not always send a resize when the tablet is turned or the page comes back.
    for (const event of ['resize', 'orientationchange', 'pageshow'] as const) window.addEventListener(event, () => view.stage.requestResize());
  }

  get frames(): number {
    return this.framesDrawn;
  }

  /** Plays the interface sound for a command and tells the player why it was refused. */
  private report(result: CommandResult): void {
    if (result === 'ok') {
      this.sound.play('click');
      return;
    }
    this.sound.play('deny');
    this.hud.toast(T.results[result], 'bad');
  }

  private step(dtSeconds: number): void {
    this.timer.begin();
    const t0 = performance.now();
    stepWorld(this.world, dtSeconds);
    this.simMsThisFrame += performance.now() - t0;
    this.timer.lap('sim');
    const events = this.world.events;
    for (let i = 0; i < events.count; i++) this.onEvent(events.items[i] as GameEvent);
    events.clear();
    // Forget regiments that are gone.
    for (const id of this.selected) {
      const r = findRegiment(this.world, id);
      if (!r || r.aliveMen === 0) this.selected.delete(id);
    }
    this.warnOfAttack();
    this.watchTown();
    this.watchMode();
  }

  /**
   * The selected regiments of a kind become as few full ones as they can: the largest takes men from the
   * others in turn, up to its full strength; those that could not join stay as they are.
   */
  private mergeSelected(kind: UnitKind): void {
    const regs = this.world.regiments.filter((r) => this.selected.has(r.id) && r.kind === kind && r.side === PLAYER && r.aliveMen > 0).sort((a, b) => b.aliveMen - a.aliveMen);
    let any = false;
    let last: CommandResult = 'notThisUnit';
    for (let i = 0; i < regs.length; i++) {
      const into = regs[i] as Regiment;
      for (let j = i + 1; j < regs.length; j++) {
        const from = regs[j] as Regiment;
        if (from.aliveMen === 0 || into.aliveMen >= into.maxMen) continue;
        const result = cmdMerge(this.world, into.id, from.id);
        if (result === 'ok') any = true;
        else last = result;
      }
    }
    for (const r of regs) if (r.aliveMen === 0) this.selected.delete(r.id);
    if (any) {
      this.sound.play('click');
      this.hud.toast(T.merged, 'good');
    } else this.report(last);
  }

  private modeSecond = -1;
  private tutorialStep = 0;

  /** The tutorial's steps, each done when the town shows it; the defence's clock. Once a second. */
  private watchMode(): void {
    // Before the clock check: while the armies are set out the clock stands.
    if (this.world.battle) {
      this.hud.setBanner(this.battleBanner(this.world, this.world.battle), true);
      return;
    }
    // Once a game second: the loop may take several steps in a frame, so not by the step count.
    const second = Math.floor(this.world.timeS);
    if (second === this.modeSecond) return;
    this.modeSecond = second;
    const world = this.world;
    if (world.mode === 'defence' && world.defence) {
      const left = Math.max(0, DEFENCE.lengthS - world.timeS);
      const next = Math.max(0, world.defence.nextS - world.timeS);
      this.hud.setBanner(`<b>${T.defenceLeft} ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</b> · ${T.wave} ${world.defence.wave} · ${T.nextWave} ${Math.ceil(next)} s`);
      return;
    }
    if (world.campaign) {
      this.hud.setBanner(this.campaignBanner(world, world.campaign), true);
      return;
    }
    if (world.reign) this.hud.setBanner(this.reignBanner(world, world.reign), true);
    if (world.mode !== 'tutorial') return;
    const town = world.towns[PLAYER];
    const has = (kind: BuildingKind): boolean => town.plots.some((b) => b !== null && b.kind === kind);
    const mine = world.regiments.filter((r) => r.side === PLAYER && r.aliveMen > 0);
    const done = [
      () => has('woodcutter'),
      () => has('farm') && has('house'),
      () => has('windmill') && has('bakery'),
      () => has('quarry'),
      () => mine.length > 0 || town.recruitQueue.length > 0,
      () => mine.some((r) => r.order === 'move' || Math.hypot(r.centreX - rallyX(PLAYER), r.centreZ - rallyZ(PLAYER)) > 25),
      () => has('barracks'),
    ];
    while (this.tutorialStep < done.length && (done[this.tutorialStep] as () => boolean)()) {
      this.tutorialStep++;
      this.sound.play('build');
    }
    const steps = T.tutorialSteps;
    this.hud.setBanner(
      this.tutorialStep >= steps.length
        ? `<b>${T.tutorialTitle}</b> · ${T.tutorialDone}`
        : `<b>${T.tutorialTitle} ${this.tutorialStep + 1}/${steps.length}</b> · ${steps[this.tutorialStep]}`,
    );
  }

  /** Played for the land: both clocks, and who holds how many of the places. */
  private reignBanner(world: World, reign: Reign): string {
    const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const held = (side: Side): number => world.points.filter((p) => p.owner === side).length;
    const foes = world.towns.map((t) => t.side).filter((s) => s !== PLAYER && !world.towns[s].absent);
    const part = (side: Side, name: string): string => {
      const text = `${name} ${'⚑'.repeat(held(side))} ${clock(Math.min(REIGN.seconds, reign.s[side]))}/${clock(REIGN.seconds)}`;
      return reign.lord === side ? `<b class="${side === PLAYER ? 'ok' : 'short'}">${text} ▶</b>` : `<span>${text}</span>`;
    };
    return `<span title="${T.reign.held}"><b>${T.reign.title}</b> · ${part(PLAYER, T.reign.ours)} · ${foes.map((s) => part(s, foes.length > 1 ? `${T.reign.theirs} ${s}` : T.reign.theirs)).join(' · ')}</span>`;
  }

  /** What the panel's hint says with nothing in hand. */
  private idleHint(): string {
    return this.world.battle ? T.battle.hint : T.hintIdle;
  }

  /** The line at the top of a quick battle: the signal's button before it, the two armies during it. */
  private battleBanner(world: World, b: BattleState): string {
    if (b.phase === 'deploy') return `<b>${T.battle.deployTitle}</b> <button data-act="begin" title="${T.battle.beginTip}">⚔ ${T.battle.begin}</button>`;
    const men = battleMen(world);
    return `<span class="ok">${T.battle.ours} ${men[0]}/${b.startMen[0]}</span> · <span class="short">${T.battle.theirs} ${men[1]}/${b.startMen[1]}</span>`;
  }

  /** The line at the top in a mission: what it asks and how long is left; the tribute's button. */
  private campaignBanner(world: World, c: CampaignState): string {
    const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const title = T.missions[c.mission - 1]?.title ?? '';
    if (c.mission === 1) {
      if (c.attacking) return `<b>${title}</b> · ${T.hostComing}`;
      const stock = world.towns[PLAYER].stock;
      const goods = Object.entries(c.tribute)
        .map(([id, n]) => {
          const have = Math.floor(stock[id as ResourceId]);
          return `<span class="${have >= (n ?? 0) ? 'ok' : 'short'}">${n} ${T.resources[id as ResourceId].toLowerCase()} (${Math.min(have, n ?? 0)})</span>`;
        })
        .join(' · ');
      const button = canPayTribute(world, c) ? ` <button data-act="tribute" title="${T.tributeTip}">${T.tributePay}</button>` : '';
      return `<b>${T.tributeTitle}</b> · ${goods} · ${T.tributeLeft} ${clock(Math.max(0, c.dueS - world.timeS))}${button}`;
    }
    if (c.mission === 3) {
      const village = settlement(world);
      const taking = village.taker === PLAYER ? ` · <span class="ok">${T.settlementTaking} ${Math.floor(village.progressS)}/${POINTS.holdS} s</span>` : '';
      const due = CAMPAIGN.reliefAtS - world.timeS;
      const struck = (c.reliefAtSettlementS ?? -1) >= 0 ? CAMPAIGN.reliefStrikesAfterS - (world.timeS - (c.reliefAtSettlementS as number)) : null;
      const relief = due > 0 ? `${T.reliefIn} ${clock(due)}` : struck !== null && struck <= 0 ? T.reliefStrikes : struck !== null ? `${T.reliefStrikes}: ${clock(struck)}` : T.reliefHere;
      return `<b>${title}</b> · ${T.settlementHis}${taking} · ${relief}`;
    }
    if (c.mission === 4) {
      const army = playerArmy(world);
      const keep = world.towns[PLAYER].keepLevel;
      const mark = (ok: boolean, text: string): string => `<span class="${ok ? 'ok' : 'short'}">${text}</span>`;
      const next = CAMPAIGN.raids[c.raidsSent ?? 0];
      const raid = next ? `${T.raidIn} ${clock(Math.max(0, next.atS - world.timeS))}` : T.raidsOver;
      const lost = (c.buildingsLost ?? 0) > 0 ? ` · ${T.buildingsLost}: ${c.buildingsLost}` : '';
      const town = world.towns[PLAYER];
      const ruins = town.plots.filter((b) => b !== null && b.ruin).length;
      const rebuilt = ` · ${T.ruinsRebuilt}: ${CAMPAIGN.ruins.length - ruins}/${CAMPAIGN.ruins.length}`;
      return `<b>${title}</b> · ${mark(army.men >= CAMPAIGN.armyGoalMen && army.regiments >= CAMPAIGN.armyGoalRegiments, `${T.armyGoal} ${army.men}/${CAMPAIGN.armyGoalMen} ${T.men}, ${army.regiments}/${CAMPAIGN.armyGoalRegiments}`)} · ${mark(keep >= CAMPAIGN.keepGoalLevel, `${T.keepGoal} ${keep}/${CAMPAIGN.keepGoalLevel}`)} · ${raid}${rebuilt}${lost}`;
    }
    if (c.mission >= 5) {
      const guard = (c.guardIds ?? []).map((id) => world.regiments.find((r) => r.id === id)).filter((r) => r && r.aliveMen > 0 && r.state !== 'routing');
      const guardMen = guard.reduce((n, r) => n + (r?.aliveMen ?? 0), 0);
      const breach = (c.breachS ?? -1) >= 0 ? `<span class="ok">${T.breachMade} ${clock(c.breachS as number)}</span>` : `${T.noBreach} · ${clock(world.timeS)}`;
      const due = CAMPAIGN.fortressReliefAtS - world.timeS;
      const relief = due > 0 ? ` · ${T.reliefIn} ${clock(due)}` : '';
      return `<b>${title}</b> · ${T.guardLeft}: ${guard.length} (${guardMen} ${T.men}) · ${breach}${relief}`;
    }
    const enemies = world.regiments.filter((r) => r.side === COMPUTER && r.aliveMen > 0).length;
    const foragers = c.foragerIds.length > 0 ? ` · ${T.foragersBack} ${clock(Math.max(0, c.foragersBackS))}` : '';
    return `<b>${title}</b> · ${T.campLeft}: ${enemies}${foragers}`;
  }

  /** When ladders were last reported thrown down: several go over together. */
  private ladderToastS = -99;
  private fireToastS = -99;
  /** Whose guard the merchants were last seen under, and what they carry. */
  private caravanOwner: Side | -1 = -1;
  private cargoText = '';

  private distanceFromCamera(x: number, z: number): number {
    const cam = this.view.stage.camera.position;
    return Math.hypot(cam.x - x, cam.y - heightAtM(x, z), cam.z - z);
  }

  /** Tells the sound what the camera looks at, four times a second. */
  private listen(frameSeconds: number): void {
    this.listenS -= frameSeconds;
    if (this.listenS > 0) return;
    this.listenS = 0.25;
    const world = this.world;
    const { targetX: x, targetZ: z, distanceM } = this.camera.shown;
    // The nearer something is to where the camera looks, the more of it is heard: all within 15 m, half at 45 m.
    const heard = (d: number): number => 1 / (1 + (Math.max(0, d - 15) / 30) ** 2);
    let water = 0;
    let wood = 0;
    for (let k = 0; k < 12; k++) {
      const r = k < 6 ? 16 : 38;
      const [px, pz] = [x + Math.cos(k * 1.05) * r, z + Math.sin(k * 1.05) * r];
      if (isWater(px, pz)) water = Math.max(water, heard(r));
      wood += forestCoverAt(px, pz) / 12;
    }
    let town = 0;
    for (const p of world.people) if (p.alive && (p.act === 'work' || p.act === 'build')) town += heard(Math.hypot(p.x - x, p.z - z)) / 6;
    let fire = 0;
    for (const t of world.towns) for (const b of t.plots) if (b?.fire) fire = Math.max(fire, b.fire * heard(Math.hypot(b.x - x, b.z - z)));
    // A battle for the minstrels: the player's men at grips, two regiments of them or more, and a while after.
    if (world.regiments.filter((r) => r.side === PLAYER && r.aliveMen > 0 && isEngaged(r)).length >= 2) this.battleS = 14;
    else this.battleS = Math.max(0, this.battleS - 0.25);
    const hour = this.view.hour;
    this.sound.live(
      { near: 1 / (1 + (distanceM / 95) ** 2), hour, rain: strengthOf(world, 'rain'), gale: strengthOf(world, 'gale'), water, wood: Math.min(1, wood * 1.4), town: Math.min(1, town), fire },
      this.battleS > 0 ? 'battle' : hour >= 20 || hour < 5.5 ? 'night' : 'day',
    );
  }
  private listenS = 0;
  private battleS = 0;

  private noteCaravan(): void {
    const c = this.world.trade?.caravan;
    this.caravanOwner = c?.owner ?? -1;
    if (c) this.cargoText = RESOURCE_IDS.filter((id) => (c.cargo[id] ?? 0) > 0).map((id) => `${T.resources[id].toLowerCase()} ${c.cargo[id]}`).join(', ');
  }

  private onEvent(e: GameEvent): void {
    const mine = e.side === PLAYER;
    const distanceM = this.distanceFromCamera(e.x, e.z);
    switch (e.kind) {
      case 'meleeHit':
        this.sound.play('clash', distanceM);
        break;
      case 'arrowShot':
        this.sound.play('arrow', distanceM);
        break;
      case 'gunShot':
        this.sound.play('cannon', distanceM);
        this.view.gunSmoke(e.x, e.z, false);
        break;
      case 'musketShot':
        this.sound.play('musket', distanceM);
        this.view.musketSmoke(e.x, e.z);
        break;
      case 'mortarShot':
        this.sound.play('mortar', distanceM);
        this.view.gunSmoke(e.x, e.z, true);
        break;
      case 'stoneFall':
        this.sound.play('stone', distanceM);
        this.view.shotFell(e.x, e.z);
        break;
      case 'arrowHit':
      case 'death':
        this.sound.play('thud', distanceM);
        break;
      case 'charge':
        this.sound.play('horn', distanceM);
        break;
      case 'rout':
        this.sound.play('hornLow', distanceM);
        this.hud.toast(mine ? T.routed : T.enemyRouted, mine ? 'bad' : 'good', mine ? [e.x, e.z] : null);
        break;
      case 'shattered':
        this.sound.play('hornLow', distanceM);
        this.hud.toast(mine ? T.shattered : T.enemyRouted, mine ? 'bad' : 'good', mine ? [e.x, e.z] : null);
        break;
      case 'rally':
        if (mine) this.hud.toast(T.rallied, 'good');
        break;
      case 'built':
        if (mine) {
          this.sound.play('build');
          this.hud.toast(T.built, 'good');
        }
        break;
      case 'garrisoned':
        if (mine) this.hud.toast(T.garrisoned, 'good');
        break;
      case 'wallBroken':
        this.sound.play('stone', distanceM);
        if (!mine) this.hud.toast(T.wallBroken, 'bad', [e.x, e.z]);
        break;
      case 'gearReady':
        if (mine) {
          this.sound.play('build');
          this.hud.toast(T.siege.ready, 'good');
        }
        break;
      case 'laddersUp':
        this.sound.play('build', distanceM);
        this.hud.toast(mine ? T.siege.laddersUp : T.siege.enemyLadders, mine ? 'good' : 'bad', mine ? null : [e.x, e.z]);
        break;
      case 'ladderDown':
        this.sound.play('thud', distanceM);
        if (this.world.timeS - this.ladderToastS > 5) this.hud.toast(T.siege.laddersDown, mine ? 'bad' : 'good', mine ? [e.x, e.z] : null);
        this.ladderToastS = this.world.timeS;
        break;
      case 'ramHit':
        this.sound.play('ram', distanceM);
        break;
      case 'rearmed':
        if (mine) {
          this.sound.play('build');
          this.hud.toast(T.rearmed, 'good');
        }
        break;
      case 'reinforced':
        if (mine) {
          this.sound.play('build');
          this.hud.toast(T.reinforced, 'good', [e.x, e.z]);
        }
        break;
      case 'captainFell':
        if (mine) this.hud.toast(T.captainFell, 'bad', [e.x, e.z]);
        break;
      case 'promoted':
        if (mine) this.hud.toast(T.promoted, 'good', [e.x, e.z]);
        break;
      case 'unpaid':
        if (mine) this.hud.toast(T.unpaid, 'bad', [townX(PLAYER), townZ(PLAYER)]);
        break;
      case 'transportRaised':
        if (mine) {
          this.sound.play('build');
          this.hud.toast(T.transportRaised, 'good');
        }
        break;
      case 'paid':
        if (mine) this.hud.toast(T.paid, 'good');
        break;
      case 'recruited':
        if (mine) {
          this.sound.play('build');
          this.hud.toast(T.recruited, 'good');
        }
        break;
      case 'destroyed':
        this.sound.play('thud', distanceM);
        if (mine) this.hud.toast(T.lost, 'bad', [e.x, e.z]);
        break;
      case 'starving':
        if (mine) this.hud.toast(T.starving, 'bad', [townX(PLAYER), townZ(PLAYER)]);
        break;
      case 'fed':
        if (mine) this.hud.toast(T.fed, 'good');
        break;
      case 'generalFell':
        this.sound.play('hornLow', distanceM);
        this.hud.toast(mine ? T.generalFell : T.enemyGeneralFell, mine ? 'bad' : 'good', [e.x, e.z]);
        break;
      case 'greatBuilt': {
        // News on every side: whose, and where (the toast's "show" takes the camera there).
        const town = this.world.towns[e.side];
        const b = town?.plots.find((p) => p !== null && Math.hypot(p.x - e.x, p.z - e.z) < 0.5) ?? null;
        const name = b ? T.buildings[b.kind].name : '';
        this.sound.play(mine ? 'build' : 'hornLow');
        this.hud.toast((mine ? T.greatBuiltMine : T.greatBuiltOther).replace('{b}', name), mine ? 'good' : 'bad', [e.x, e.z]);
        break;
      }
      case 'ageEntered': {
        const level = this.world.towns[e.side]?.keepLevel ?? 4;
        const age = T.eras[Math.min(2, level - 3)] ?? '';
        this.hud.toast((mine ? T.ageEnteredMine : T.ageEnteredOther).replace('{a}', age), mine ? 'good' : 'bad', [e.x, e.z]);
        break;
      }
      case 'keepRaised':
        if (mine) {
          this.sound.play('build');
          this.hud.toast(T.keepRaised, 'good', [e.x, e.z]);
        }
        break;
      case 'reliefCame':
        this.hud.toast(T.reliefHere, 'bad', [e.x, e.z]);
        this.sound.play('hornLow');
        break;
      case 'sally':
        this.hud.toast(T.sallyOut, 'bad', [e.x, e.z]);
        this.sound.play('horn');
        break;
      case 'breach':
        this.hud.toast(`${T.breachMade}!`, 'good', [e.x, e.z]);
        break;
      case 'townFell':
        this.hud.toast(T.townFell, 'good', [e.x, e.z]);
        this.sound.play('horn');
        break;
      case 'raidCame':
        this.hud.toast(T.raidComing, 'bad', [e.x, e.z]);
        this.sound.play('hornLow');
        break;
      case 'pointTaken': {
        const p = this.world.points.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 1);
        if (p) this.hud.toast(`${mine ? T.pointTaken : T.pointLost} ${T.points[p.kind]}`, mine ? 'good' : 'bad', [p.x, p.z]);
        break;
      }
      case 'weatherTurned': {
        const w = this.world.weather;
        if (w) this.hud.toast(w.on && w.kind !== 'clear' ? T.weatherAbout[w.kind] : T.weatherOver);
        break;
      }
      case 'caravanCame':
        this.noteCaravan();
        this.hud.toast(T.caravan.came, 'good', [e.x, e.z]);
        break;
      case 'caravanTaken': {
        // Whose they were a moment ago tells how the news is put.
        const had = this.caravanOwner;
        this.noteCaravan();
        if (mine) this.sound.play('horn', distanceM);
        this.hud.toast(mine ? (had === -1 ? T.caravan.ours : T.caravan.retaken) : had === PLAYER ? T.caravan.lost : T.caravan.theirs, mine ? 'good' : 'bad', [e.x, e.z]);
        break;
      }
      case 'caravanIn':
        this.caravanOwner = -1;
        this.hud.toast(mine ? `${T.caravan.home}: ${this.cargoText}` : T.caravan.enemyHome, mine ? 'good' : 'bad');
        break;
      case 'caravanGone':
        this.caravanOwner = -1;
        this.hud.toast(T.caravan.gone, 'good');
        break;
      case 'happened': {
        const kind = this.world.happening?.last;
        if (kind) this.hud.toast(T.happenings[kind].about, kind === 'sickness' || kind === 'sparks' ? 'bad' : 'good');
        break;
      }
      case 'fireStarted':
        if (mine && this.world.timeS - this.fireToastS > 25) {
          this.sound.play('bell', distanceM * 0.4);
          this.fireToastS = this.world.timeS;
          this.hud.toast(T.fire.broke, 'bad', [e.x, e.z]);
        }
        break;
      case 'fireOut':
        if (mine) this.hud.toast(T.fire.out, 'good');
        break;
      case 'reignBegun':
      case 'reignEnded': {
        const began = e.kind === 'reignBegun';
        this.hud.toast(began ? (mine ? T.reign.begun : T.reign.begunFoe) : mine ? T.reign.ended : T.reign.endedFoe, began === mine ? 'good' : 'bad');
        if (began) this.sound.play(mine ? 'horn' : 'hornLow');
        break;
      }
      case 'reignNear': {
        const left = Math.ceil((REIGN.seconds - (this.world.reign?.s[e.side] ?? 0)) / 60);
        this.hud.toast(`${mine ? T.reign.near : T.reign.nearFoe} ${left} min`, mine ? 'good' : 'bad');
        this.sound.play(mine ? 'horn' : 'hornLow');
        break;
      }
      case 'gameOver':
        // The event's side is the winner.
        this.sound.play(mine ? 'fanfare' : 'hornLow');
        this.onEnd?.(e.side);
        break;
    }
  }

  private warnOfAttack(): void {
    if (this.world.battle) return;
    if (this.world.timeS - this.lastWarningS < WARNING_GAP_S) return;
    for (const r of this.world.regiments) {
      if (r.side === PLAYER || r.aliveMen === 0) continue;
      if (Math.hypot(r.centreX - townX(PLAYER), r.centreZ - townZ(PLAYER)) > AI.defendRadiusM) continue;
      this.lastWarningS = this.world.timeS;
      this.sound.play('horn');
      this.hud.toast(T.attackWarning, 'bad', [r.centreX, r.centreZ]);
      return;
    }
  }

  /** Seconds each of the player's workshops has had a full yard, and when it last raised the alarm. */
  private readonly fullSince = new Map<number, number>();
  private readonly fullWarned = new Map<number, number>();
  private lastRaidS = -1e9;

  /**
   * Alarms the simulation has no event for, looked at once a second: an enemy regiment among the
   * player's buildings (not just near the keep), and a workshop whose yard has been full a minute.
   */
  private watchTown(): void {
    if (this.world.stepCount % 60 !== 0) return;
    const town = this.world.towns[PLAYER];
    const now = this.world.timeS;
    if (now - this.lastRaidS > RAID_GAP_S) {
      raid: for (const r of this.world.regiments) {
        if (r.side === PLAYER || r.aliveMen === 0) continue;
        for (const b of town.plots) {
          if (!b || Math.hypot(b.x - r.centreX, b.z - r.centreZ) > RAID_RADIUS_M) continue;
          this.lastRaidS = now;
          this.sound.play('horn');
          this.hud.toast(`${T.raid} ${T.buildings[b.kind].name}`, 'bad', [b.x, b.z]);
          break raid;
        }
      }
    }
    town.plots.forEach((b, plot) => {
      const state = b ? workState(b) : 'waiting';
      if (!b || (state !== 'yardFull' && state !== 'noTrees')) {
        this.fullSince.delete(plot);
        return;
      }
      const since = this.fullSince.get(plot) ?? now;
      this.fullSince.set(plot, since);
      if (now - since < YARD_FULL_ALARM_S || now - (this.fullWarned.get(plot) ?? -1e9) < YARD_FULL_ALARM_S * 3) return;
      this.fullWarned.set(plot, now);
      this.hud.toast(`${state === 'noTrees' ? T.noTreesAlarm : T.yardFullAlarm} ${T.buildings[b.kind].name}`, 'plain', [b.x, b.z]);
    });
  }

  private render(frameSeconds: number): void {
    const frameT0 = performance.now();
    if (frameSeconds > 0) this.fps += (1 / frameSeconds - this.fps) * 0.05;
    this.controls.update(frameSeconds);
    this.camera.update(frameSeconds);
    this.timer.begin();
    const placing = this.updateTool();
    const drawT0 = performance.now();
    this.view.render(this.world, this.camera, this.selected, this.selectedPlot, placing === 'ghost' ? this.ghost : null, placing === 'none' ? null : this.tiles, frameSeconds);
    const drawMs = performance.now() - drawT0;
    this.timer.lap('draw');
    this.updateCorners();
    const tool = this.tool === null ? '' : this.tool.kind === 'build' ? this.tool.building : this.tool.kind;
    this.listen(frameSeconds);
    this.hud.update(this.world, { regiments: this.selected, plot: this.selectedPlot, tool }, (x, y, z, out) => this.view.project(x, y, z, out), heightAtM, this.corners, frameSeconds);
    // Yes / No / Turn over a marked building, where it stands on the screen.
    const spot = placing === 'ghost' ? this.pendingSpot() : null;
    if (spot && this.view.project(spot.x, heightAtM(spot.x, spot.z) + 3, spot.z, this.confirmAt)) {
      // How big the building is on the screen: the panel's parts go above and below it, not over it.
      const cx = this.confirmAt.x;
      const cy = this.confirmAt.y;
      let sizePx = 0;
      const reach = TOWN.buildingRadiusM + 1.5;
      for (const [dx, dz] of [[reach, 0], [0, reach], [-reach, 0], [0, -reach]] as const) {
        if (this.view.project(spot.x + dx, heightAtM(spot.x, spot.z) + 3, spot.z + dz, this.confirmEdge)) sizePx = Math.max(sizePx, 2 * Math.abs(this.confirmEdge.y - cy));
      }
      this.hud.showConfirm(cx, cy, sizePx * 1.35, this.ghost.allowed);
    } else this.hud.hideConfirm();
    this.updateHover(frameSeconds);
    this.timer.lap('hud');
    if (this.hud.debugVisible) this.hud.setDebugText(this.debugText());
    if (!this.loop.paused && this.world.winner === -1) {
      this.view.stage.governor.onTimeS = this.loop.pace.onTimeS;
      this.view.stage.governor.update(frameSeconds);
      this.view.stage.watchFrames(frameSeconds);
    }
    // The pause banner follows the loop (the menu pauses and resumes it too).
    this.hud.setPaused(this.loop.paused);
    this.framesDrawn++;
    if (this.bench) {
      const info = this.view.stage.renderer.info.render;
      // CPU of the frame: its simulation steps, the scene's render call and the interface.
      this.bench.frame(frameSeconds, this.simMsThisFrame + (performance.now() - frameT0), info.drawCalls, info.triangles, this.simMsThisFrame, drawMs);
    }
    this.simMsThisFrame = 0;
  }

  /**
   * The benchmark (docs/ROUTINE.md R8): the six named views in turn, each settled for a second and then measured for
   * five, with the governor off, the game running. Returns the table to read (and paste into RESULTS.md).
   */
  async benchmark(): Promise<string> {
    const governor = this.view.stage.governor;
    const wasEnabled = governor.enabled;
    governor.enabled = false;
    governor.reset();
    // Nor any limit on the frames: what the device can do, not what it was asked to.
    const { maxFps } = this.loop.pace;
    this.loop.pace.maxFps = 0;
    const paused = this.loop.paused;
    this.loop.paused = false;
    const waitS = (seconds: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, seconds * 1000));
    const rows = [];
    for (const name of BENCH_SPOTS) {
      this.spot(name);
      await waitS(BENCH_SETTLE_S);
      this.bench = new BenchRecorder();
      await waitS(BENCH_MEASURE_S);
      // A slow device draws few frames in five seconds: at least a few, for at most half a minute more.
      for (let extra = 0; this.bench.frames < BENCH_MIN_FRAMES && extra < 120; extra++) await waitS(0.25);
      rows.push(this.bench.finish(name, this.view.stage.passTimer));
      this.bench = null;
    }
    // The town again at the lowest resolution the governor may go to: what it buys a device short of pixels.
    const floor = this.view.stage.governorFloor;
    if (floor < 1) {
      this.view.stage.setScale(floor);
      this.spot('town');
      await waitS(BENCH_SETTLE_S);
      this.bench = new BenchRecorder();
      await waitS(BENCH_MEASURE_S);
      for (let extra = 0; this.bench.frames < BENCH_MIN_FRAMES && extra < 120; extra++) await waitS(0.25);
      rows.push(this.bench.finish(`town @${Math.round(floor * 100)}%`, this.view.stage.passTimer));
      this.bench = null;
      this.view.stage.setScale(1);
    }
    governor.enabled = wasEnabled;
    this.loop.pace.maxFps = maxFps;
    this.loop.paused = paused;
    const stage = this.view.stage;
    return formatBench(`Marchland ${stage.settings.quality} · ${stage.backendName} · ${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}`, rows);
  }

  /** Ground points at the four screen corners, for the minimap; corners that see sky fall back to far points. */
  private updateCorners(): void {
    const w = this.view.stage.canvas.clientWidth;
    const h = this.view.stage.canvas.clientHeight;
    const xs = [0, w, w, 0];
    const ys = [0, 0, h, h];
    for (let i = 0; i < 4; i++) {
      if (this.ground(xs[i] as number, ys[i] as number, this.hit)) {
        this.corners[i * 2] = this.hit.x;
        this.corners[i * 2 + 1] = this.hit.z;
      } else {
        this.corners[i * 2] = this.ray.ox + this.ray.dx * 2000;
        this.corners[i * 2 + 1] = this.ray.oz + this.ray.dz * 2000;
      }
    }
  }

  private debugText(): string {
    const info = this.view.stage.renderer.info.render;
    const stage = this.view.stage;
    let men = 0;
    for (const r of this.world.regiments) men += r.aliveMen;
    return [
      `${this.fps.toFixed(0)} fps · ${stage.backendName} · ${stage.settings.quality} · scale ${stage.governorLabel}`,
      `draw calls ${info.drawCalls} · triangles ${(info.triangles / 1000).toFixed(0)} k`,
      `cpu ms: ${this.timer.summary()}`,
      stage.passTimer.summary(),
      `soldiers ${men} · regiments ${this.world.regiments.length} · computer: ${this.world.ais.map((a) => `${a.side} ${a.mode} wave ${a.wave}`).join(', ') || '-'}`,
    ].join('\n');
  }

  /** Names what is under the cursor (ten times a second): a building, a regiment, an outcrop, the forest, a lake. */
  private updateHover(frameSeconds: number): void {
    this.hoverAgeS += frameSeconds;
    if (this.hoverAgeS < 0.1) return;
    this.hoverAgeS = 0;
    if (this.tool || this.controls.touchInput || !this.controls.cursor(this.cursor) || !this.ground(this.cursor.x, this.cursor.y, this.hit)) {
      this.hud.hover('', 0, 0);
      return;
    }
    this.hud.hover(this.describeGround(this.hit.x, this.hit.z), this.cursor.x, this.cursor.y);
  }

  private describeGround(x: number, z: number): string {
    for (const side of SIDES) {
      const whose = side === PLAYER ? T.hover.yours : T.hover.enemy;
      if (!this.world.battle && Math.hypot(x - townX(side), z - townZ(side)) < TOWN.keepRadiusM) return `${T.keep} (${whose})`;
      const plot = this.plotAt(x, z, side);
      const b = plot >= 0 ? this.world.towns[side].plots[plot] : null;
      if (b) return `${T.buildings[b.kind].name} · ${T.level} ${b.level} (${whose})`;
      const r = this.regimentAt(x, z, side);
      if (r) return `${T.units[r.kind].name} · ${r.aliveMen} ${T.men} (${whose})`;
    }
    const c = this.world.trade?.caravan;
    if (c && Math.hypot(x - c.x, z - c.z) < CARAVAN.takeM) {
      const cargo = RESOURCE_IDS.filter((id) => (c.cargo[id] ?? 0) > 0).map((id) => `${T.resources[id].toLowerCase()} ${c.cargo[id]}`).join(', ');
      return `${T.caravan.tip} (${c.owner === -1 ? T.nobodys : c.owner === PLAYER ? T.hover.yours : T.hover.enemy}): ${cargo}`;
    }
    for (const p of this.world.points) {
      if (Math.hypot(x - p.x, z - p.z) > POINTS.radiusM) continue;
      const holder = p.owner === -1 ? T.nobodys : p.owner === PLAYER ? T.hover.yours : T.hover.enemy;
      const taking = p.taker === -1 ? '' : ` · ${T.taking}: ${p.taker === PLAYER ? T.hover.yours : T.hover.enemy} ${Math.floor((p.progressS / POINTS.holdS) * 100)}%`;
      return `${T.points[p.kind]} (${holder})${taking} — ${T.pointAbout}`;
    }
    const wall = wallCellAt(this.world.nav, x, z);
    if (wall >= 0) {
      const mine = this.world.nav.wallSide[wall] === PLAYER;
      if (mine && this.world.nav.wallGate[wall] === 1) return `${T.siege.gate} (${T.hover.yours})`;
      return mine ? T.siege.ownWall : T.siege.enemyWall;
    }
    for (const d of DEPOSITS) if (Math.hypot(x - d.x, z - d.z) < TOWN.depositRadiusM) return d.kind === 'stone' ? T.hover.stone : T.hover.ore;
    if (isWater(x, z)) return T.hover.lake;
    const rock = cliffKind(x, z);
    if (rock) return T.hover[rock];
    if (forestCoverAt(x, z) > 0.5) return T.hover.forest;
    return '';
  }

  // ---- placing buildings and roads -----------------------------------------

  private setHint(text: string): void {
    if (text === this.hint) return;
    this.hint = text;
    this.hud.setHint(text);
  }

  private pickTool(tool: Tool): void {
    if (this.world.battle) return;
    this.sound.unlock();
    this.sound.play('click');
    // The same building picked again puts it down (a touch screen has no Esc or right button).
    if (tool.kind === 'build' && this.tool?.kind === 'build' && this.tool.building === tool.building) {
      this.tool = null;
      this.setHint(this.idleHint());
      return;
    }
    // The road (or wall) picked again: first lets go of a start point already set, then puts the tool down.
    if ((tool.kind === 'road' || tool.kind === 'wall') && this.tool?.kind === tool.kind) {
      this.dropTool();
      return;
    }
    this.tool = tool;
    this.selected.clear();
    this.selectedPlot = NOWHERE;
  }

  /** Puts down the tool; a road in the middle of a stretch first lets go of its start. */
  private dropTool(): void {
    if (this.tool && (this.tool.kind === 'road' || this.tool.kind === 'wall') && this.tool.started) this.tool.started = false;
    else this.tool = null;
    if (!this.tool) this.setHint(this.idleHint());
  }

  /** The spot marked for the building in hand, if any (touch). */
  private pendingSpot(): { x: number; z: number } | null {
    return this.pending && this.pending.tool === this.tool ? this.pending : null;
  }

  /** Yes on the panel over a marked building: it is built there (and the tool put down); refused, it stays marked. */
  private confirmBuild(): void {
    const spot = this.pendingSpot();
    const tool = this.tool;
    if (!spot || tool?.kind !== 'build') return;
    const result = cmdBuild(this.world, PLAYER, tool.building, spot.x, spot.z, this.yawOf(tool, spot.x, spot.z));
    this.report(result);
    if (result !== 'ok') return;
    this.pending = null;
    this.dropTool();
  }

  /** R, or Turn on the panel: the building in hand (or the gate) a step round. */
  private turnTool(): void {
    const tool = this.tool;
    if (tool?.kind === 'gate') tool.turns = (tool.turns + 1) % 2;
    if (tool?.kind !== 'build') return;
    const step = this.gridOn ? 2 : 1;
    // On the grid the door must look onto a street: a step that leaves it facing the same way is skipped, so Turn
    // always turns it (where only one way looks onto a street, the hint says so).
    const x = this.ghost.x;
    const z = this.ghost.z;
    const before = this.yawOf(tool, x, z);
    for (let k = 0; k < 8 / step; k++) {
      tool.turns = (tool.turns + step) % 8;
      if (Math.abs(angleDelta(this.yawOf(tool, x, z), before)) > 0.01) return;
    }
    this.hud.toast(T.turnOneStreet, 'bad');
  }

  private yawOf(tool: Tool & { kind: 'build' }, x: number, z: number): number {
    // The door looks along one of the map's four axes, the one nearest the way to the keep: buildings stand
    // square to each other and to the roads, not turned round the keep like spokes. R turns by an eighth
    // (by a quarter on the grid).
    const quarter = Math.round(yawToKeep(PLAYER, x, z) / (Math.PI / 2));
    const yaw = quarter * (Math.PI / 2) + (this.gridOn ? Math.floor(tool.turns / 2) * (Math.PI / 2) : (tool.turns * Math.PI) / 4);
    // On the grid the door looks onto a street of the chessboard plan (R picks the other street of the corner).
    return this.gridOn ? streetYaw(PLAYER, x, z, yaw) : yaw;
  }

  /** Buildings on the grid: TOWN.gridM squares, lined up with the road cells, one corner at the keep. */
  private gridOn = true;
  /** The player's orders go at the run (pace buttons, B). */
  private runMode = false;

  private snap(v: number, origin: number): number {
    return origin + Math.round((v - origin) / TOWN.gridM) * TOWN.gridM;
  }

  private placeX(x: number): number {
    return this.gridOn ? this.snap(x, Math.round(townX(PLAYER) / ROADS.cellM) * ROADS.cellM) : x;
  }

  private placeZ(z: number): number {
    return this.gridOn ? this.snap(z, Math.round(townZ(PLAYER) / ROADS.cellM) * ROADS.cellM) : z;
  }

  private toggleGrid(): void {
    this.gridOn = !this.gridOn;
    this.hud.gridOn = this.gridOn;
    // A road begun goes on from the same place, guided or straight.
    if (this.tool?.kind === 'road' && this.tool.started) this.tool.from = snapRoadEnd(this.world, PLAYER, this.tool.fromX, this.tool.fromZ);
    try {
      localStorage.setItem('marchland.grid', this.gridOn ? '1' : '0');
    } catch {
      // No storage (private window): the switch lasts this game only.
    }
    this.sound.play('click');
  }

  /** A click with a tool in hand: places the building, or sets the next point of the road. */
  private useTool(x: number, z: number, keep: boolean): void {
    const tool = this.tool;
    if (!tool) return;
    if (tool.kind === 'build') {
      const bx = this.placeX(x);
      const bz = this.placeZ(z);
      const yaw = this.yawOf(tool, bx, bz);
      const result = cmdBuild(this.world, PLAYER, tool.building, bx, bz, yaw);
      this.report(result);
      // The grid only places and turns the building to the blocks; the player lays the roads himself.
      if (result === 'ok' && !keep) this.dropTool();
      return;
    }
    if (tool.kind === 'gate') {
      const result = cmdBuildGate(this.world, PLAYER, x, z, tool.turns % 2 === 1);
      this.report(result);
      if (result === 'ok' && !keep) this.dropTool();
      return;
    }
    if (tool.kind === 'road' && this.gridOn) {
      this.useWay(tool, snapRoadEnd(this.world, PLAYER, x, z), keep);
      return;
    }
    if (tool.started) {
      const result = tool.kind === 'wall' ? cmdBuildWall(this.world, PLAYER, tool.fromX, tool.fromZ, x, z) : cmdBuildRoad(this.world, PLAYER, tool.fromX, tool.fromZ, x, z);
      this.report(result);
      if (result !== 'ok') return;
      // A stretch is a start and an end: the next click begins a new one. With Shift the next stretch
      // goes on from this end instead (a road round a corner).
      if (!keep) {
        tool.started = false;
        return;
      }
    } else {
      this.sound.play('click');
    }
    tool.fromX = x;
    tool.fromZ = z;
    tool.started = true;
  }

  /** A click with the road in hand while the grid is on: its ends hold to doors, roads and street lines, and it finds its own way between them. */
  private useWay(tool: Tool & { kind: 'road' | 'wall' }, end: RoadEnd, keep: boolean): void {
    if (tool.started && tool.from) {
      const cells = wayCells(this.world, PLAYER, tool.from, end).length;
      if (cells === 0) this.hud.toast(T.wayThere, 'bad');
      else {
        const result = cmdBuildWay(this.world, PLAYER, tool.from, end);
        this.report(result);
        if (result !== 'ok') return;
      }
      if (!keep) {
        tool.started = false;
        return;
      }
    } else this.sound.play('click');
    tool.from = end;
    tool.fromX = end.x;
    tool.fromZ = end.z;
    tool.started = true;
  }

  /** The end the way in the preview leads to, and when it may be looked for again: a long way takes some milliseconds, so the slower the search, the seldomer. */
  private wayTo: RoadEnd | null = null;
  private wayNextMs = 0;

  /** The road in hand while the grid is on: where it would start, or the way it would take, on the ground. */
  private previewWay(tool: Tool & { kind: 'road' | 'wall' }, pointing: boolean): 'none' | 'tiles' {
    const levels: number[] = [];
    const mark = (end: RoadEnd): void => {
      this.tiles.values.push(end.x, end.z, ROADS.cellM * 0.8, ROADS.cellM * 0.8, end.kind === 'free' || end.kind === 'lane' ? 0 : Math.PI / 4);
      levels.push(TILE_KIND_DOOR);
    };
    this.tiles.allowed = true;
    const from = tool.started ? tool.from : undefined;
    if (from) mark(from);
    let hint = from ? T.hintWayEnd : T.hintWayStart;
    if (pointing) {
      const end = snapRoadEnd(this.world, PLAYER, this.hit.x, this.hit.z);
      if (from) {
        const now = performance.now();
        if (!this.wayTo || now >= this.wayNextMs) {
          this.wayTo = end;
          wayCells(this.world, PLAYER, from, end);
          this.wayNextMs = now + (performance.now() - now) * WAY_REST;
        }
        const to = this.wayTo;
        const cells = wayCells(this.world, PLAYER, from, to);
        for (const i of cells) {
          this.tiles.values.push(cellX(i), cellZ(i), ROADS.cellM, ROADS.cellM, 0);
          levels.push(1);
        }
        const cost = wayCost(this.world, PLAYER, from, to);
        const inReach = mayLayRoadAt(PLAYER, to.x, to.z) && mayLayRoadAt(PLAYER, from.x, from.z);
        this.tiles.allowed = inReach && this.world.towns[PLAYER].stock.stone >= cost;
        hint = `${from.x === to.x && from.z === to.z ? T.hintWayNearest : T.hintWayEnd} ${cells.length === 0 ? T.wayThere : `${cost} ${T.roadCost}`}${inReach ? '' : ` — ${T.results.tooFar}`}`;
      }
      mark(end);
      this.gridDots(this.placeX(this.hit.x), this.placeZ(this.hit.z), levels);
    }
    this.setHint(hint);
    this.tiles.levels = levels;
    this.tiles.count = levels.length;
    return levels.length > 0 ? 'tiles' : 'none';
  }

  /** The grid squares round the pointer that nothing stands on, as dots: the road runs between them. */
  private gridDots(x: number, z: number, levels: number[]): void {
    for (let i = -2; i <= 2; i++) {
      for (let k = -2; k <= 2; k++) {
        const dx = x + i * TOWN.gridM;
        const dz = z + k * TOWN.gridM;
        if (isBuiltOn(this.world.nav, dx, dz)) continue;
        this.tiles.values.push(dx, dz, 1.2, 1.2, 0);
        levels.push(1);
      }
    }
  }

  /** Once a frame: where the cursor would put the tool. Fills the ghost and the tiles; says which of them to draw. */
  private updateTool(): 'none' | 'ghost' | 'tiles' {
    const tool = this.tool;
    if (!tool) {
      this.tiles.count = 0;
      this.tiles.values.length = 0;
      this.tiles.levels = undefined;
      return this.previewFacing() ? 'tiles' : 'none';
    }
    const pointing = this.controls.cursor(this.cursor) && this.ground(this.cursor.x, this.cursor.y, this.hit);
    this.tiles.count = 0;
    this.tiles.values.length = 0;
    this.tiles.levels = undefined;
    if (tool.kind === 'build') {
      const spot = this.pendingSpot();
      if (!pointing && !spot) {
        this.setHint(`${T.buildings[tool.building].name}: ${this.controls.touchInput ? T.hintBuildTouch : T.hintBuild}`);
        return 'none';
      }
      const gx = spot ? spot.x : this.placeX(this.hit.x);
      const gz = spot ? spot.z : this.placeZ(this.hit.z);
      const yaw = this.yawOf(tool, gx, gz);
      const check = checkSite(this.world, PLAYER, tool.building, gx, gz, yaw);
      this.ghost.kind = tool.building;
      this.ghost.x = gx;
      this.ghost.z = gz;
      this.ghost.yawRad = yaw;
      this.ghost.allowed = check.result === 'ok';
      // A farm shows the fields it would take, each strip in the colour of the level that works it.
      const levels: number[] = [];
      check.site.strips.forEach((strip, k) => {
        this.tiles.values.push(strip.x, strip.z, FIELDS.stripLengthM, FIELDS.stripWidthM, yaw);
        levels.push(FIELDS.stripsPerLevel.findIndex((n) => k < n) + 1);
      });
      // The ground it takes and its door, turning with it: so it is not set down across a road.
      const reach = TOWN.buildingRadiusM;
      this.tiles.values.push(gx, gz, reach * 2, reach * 2, yaw);
      levels.push(TILE_KIND_FOOTPRINT);
      const doorM = reach + 0.9;
      this.tiles.values.push(gx + Math.sin(yaw) * doorM, gz + Math.cos(yaw) * doorM, 1.8, 1.4, yaw);
      levels.push(TILE_KIND_DOOR);
      this.tiles.values.push(gx + Math.sin(yaw) * (reach - 0.6), gz + Math.cos(yaw) * (reach - 0.6), 0.5, 1.6, yaw);
      levels.push(TILE_KIND_DOOR);
      // And an arrow out of the door, the way the building faces: plain to see from afar and while it turns.
      const shaftM = doorM + 0.9 + ARROW_SHAFT_M / 2;
      this.tiles.values.push(gx + Math.sin(yaw) * shaftM, gz + Math.cos(yaw) * shaftM, ARROW_WIDTH_M, ARROW_SHAFT_M, yaw);
      levels.push(TILE_KIND_DOOR);
      const tipM = doorM + 0.9 + ARROW_SHAFT_M + ARROW_WIDTH_M;
      const tipX = gx + Math.sin(yaw) * tipM;
      const tipZ = gz + Math.cos(yaw) * tipM;
      for (const side of [-1, 1]) {
        const barYaw = yaw + Math.PI + (side * Math.PI) / 4;
        const back = ARROW_HEAD_M / 2 - ARROW_WIDTH_M / 2;
        this.tiles.values.push(tipX + Math.sin(barYaw) * back, tipZ + Math.cos(barYaw) * back, ARROW_WIDTH_M, ARROW_HEAD_M, barYaw);
        levels.push(TILE_KIND_DOOR);
      }
      this.tiles.levels = levels;
      this.tiles.count = levels.length;
      if (this.gridOn) {
        // The neighbouring grid squares, faintly: where the next buildings of the block would go.
        for (let i = -2; i <= 2; i++) {
          for (let k = -2; k <= 2; k++) {
            if (i === 0 && k === 0) continue;
            this.tiles.values.push(gx + i * TOWN.gridM, gz + k * TOWN.gridM, 1.2, 1.2, 0);
            this.tiles.count++;
          }
        }
      }
      this.tiles.allowed = this.ghost.allowed;
      let why: string = check.result === 'ok' ? (spot ? T.hintConfirmBuild : this.controls.touchInput ? T.hintBuildTouch : T.hintBuild) : T.results[check.result];
      if (check.result === 'tooFar') {
        // How far it is: from the keep against its reach, and from the nearest building against 70 m.
        const fromKeep = Math.round(Math.hypot(gx - townX(PLAYER), gz - townZ(PLAYER)));
        const fromBuilding = nearestOwnBuildingM(this.world, PLAYER, gx, gz);
        why += ` (${T.fromKeep} ${fromKeep} / ${Math.round(reachOf(tool.building, this.world.towns[PLAYER].keepLevel))} m${Number.isFinite(fromBuilding) ? ` · ${T.fromBuilding} ${Math.round(fromBuilding)} / ${TOWN.buildingReachM} m` : ''})`;
      }
      this.setHint(`${T.buildings[tool.building].name}: ${why}`);
      return 'ghost';
    }
    if (tool.kind === 'gate') {
      // The cells it would take, green where it may go: in its own wall, or standing by itself (R turns it).
      let cells = pointing ? gateCells(this.world.nav, this.hit.x, this.hit.z, PLAYER, GATE.cells, this.roadScratch) : 0;
      const alone = pointing && cells < GATE.cells;
      if (alone) cells = freeGateCells(this.world, this.hit.x, this.hit.z, tool.turns % 2 === 1, this.roadScratch);
      for (let i = 0; i < cells; i++) this.tiles.values.push(cellX(this.roadScratch[i] as number), cellZ(this.roadScratch[i] as number), ROADS.cellM, ROADS.cellM, 0);
      this.tiles.count = cells;
      const stock = this.world.towns[PLAYER].stock;
      const stone = GATE.cost.stone + (alone ? GATE.cells * WALLS.stonePerCell : 0);
      this.tiles.allowed = cells === GATE.cells && stock.wood >= GATE.cost.wood && stock.stone >= stone;
      this.setHint(pointing && cells < GATE.cells ? `${T.gate}: ${T.results.needsWall}` : alone ? T.hintGateAlone : T.hintGate);
      return cells > 0 ? 'tiles' : 'none';
    }
    const wall = tool.kind === 'wall';
    if (!wall && this.gridOn) return this.previewWay(tool, pointing);
    if (!tool.started || !pointing) {
      this.setHint(wall ? (tool.started ? T.hintWallEnd : T.hintWallStart) : tool.started ? T.hintRoadEnd : T.hintRoadStart);
      return 'none';
    }
    const cells = wall ? wallCellsFor(this.world, PLAYER, tool.fromX, tool.fromZ, this.hit.x, this.hit.z, this.roadScratch) : roadCells(this.world.nav, tool.fromX, tool.fromZ, this.hit.x, this.hit.z, this.roadScratch);
    for (let i = 0; i < cells; i++) this.tiles.values.push(cellX(this.roadScratch[i] as number), cellZ(this.roadScratch[i] as number), ROADS.cellM, ROADS.cellM, 0);
    this.tiles.count = cells;
    const cost = wall ? wallCost(this.world, tool.fromX, tool.fromZ, this.hit.x, this.hit.z) : roadCost(this.world, tool.fromX, tool.fromZ, this.hit.x, this.hit.z);
    const inReach = mayLayRoadAt(PLAYER, this.hit.x, this.hit.z) && mayLayRoadAt(PLAYER, tool.fromX, tool.fromZ);
    this.tiles.allowed = inReach && this.world.towns[PLAYER].stock.stone >= cost;
    this.setHint(`${wall ? T.hintWallEnd : T.hintRoadEnd} ${cost} ${T.roadCost}${inReach ? '' : ` — ${T.results.tooFar}`}`);
    return 'tiles';
  }

  // ---- ControlTarget -------------------------------------------------------

  ground(screenX: number, screenY: number, out: { x: number; z: number }): boolean {
    this.view.screenRay(screenX, screenY, this.ray);
    return groundHit(this.ray, out);
  }

  /** The living regiment with a man nearest to a ground point, within reach of a click. */
  private regimentAt(x: number, z: number, side: Side): Regiment | null {
    // A wider catch from far away, where a man is a few pixels.
    const reachM = Math.max(1.8, this.camera.shown.distanceM * 0.022);
    let best: Regiment | null = null;
    let bestD2 = reachM * reachM;
    for (const r of this.world.regiments) {
      if (r.side !== side || r.aliveMen === 0) continue;
      if ((r.centreX - x) ** 2 + (r.centreZ - z) ** 2 > (r.radiusM + reachM) ** 2) continue;
      for (const s of r.soldiers) {
        if (!s.alive) continue;
        const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (d2 < bestD2) {
          best = r;
          bestD2 = d2;
        }
      }
    }
    return best;
  }

  /** The plot of `side` at a ground point: its index, -1 for the keep, -2 for none. */
  private plotAt(x: number, z: number, side: Side): number {
    if (!this.world.battle && Math.hypot(x - townX(side), z - townZ(side)) < TOWN.keepRadiusM) return -1;
    const plots = this.world.towns[side].plots;
    for (let plot = 0; plot < plots.length; plot++) {
      const b = plots[plot];
      if (b && Math.hypot(x - b.x, z - b.z) < TOWN.buildingRadiusM) return plot;
    }
    return -2;
  }

  private selectRegiment(id: number, additive: boolean): void {
    if (!additive) this.selected.clear();
    else if (this.selected.has(id)) {
      this.selected.delete(id);
      return;
    }
    this.selected.add(id);
    this.selectedPlot = NOWHERE;
    this.setHint(this.controls.touchInput ? T.hintArmyTouch : T.hintArmy);
    this.sound.play('click');
  }

  /** Takes one regiment out of the selection (its card's ×, or Ctrl and a click on it). */
  private unselectRegiment(id: number): void {
    if (!this.selected.delete(id)) return;
    if (this.selected.size === 0) this.setHint(this.idleHint());
    this.sound.play('click');
  }

  /** Puts the whole selection down (the panel's button, or Esc). */
  private unselectAll(): void {
    this.selected.clear();
    this.selectedPlot = NOWHERE;
    this.setHint(this.idleHint());
    this.sound.play('click');
  }

  select(screenX: number, screenY: number, additive: boolean, remove = false): void {
    this.sound.unlock();
    if (!this.ground(screenX, screenY, this.hit)) return;
    if (this.tool) {
      this.useTool(this.hit.x, this.hit.z, additive);
      return;
    }
    const r = this.regimentAt(this.hit.x, this.hit.z, PLAYER);
    // Ctrl and a click: out of the selection; on anything else it does nothing.
    if (remove) {
      if (r) this.unselectRegiment(r.id);
      return;
    }
    if (r) {
      const now = performance.now();
      const twice = this.lastPick.id === r.id && now - this.lastPick.atMs < 350;
      this.lastPick = { id: r.id, atMs: now };
      if (twice && !additive) this.selectKindOnScreen(r.kind);
      else this.selectRegiment(r.id, additive);
      return;
    }
    if (additive) return;
    this.selected.clear();
    const plot = this.plotAt(this.hit.x, this.hit.z, PLAYER);
    // A building, the keep (KEEP), or nothing (NOWHERE).
    this.selectedPlot = plot;
    if (plot !== NOWHERE) this.sound.play('click');
    this.setHint(this.idleHint());
  }

  boxSelect(x0: number, y0: number, x1: number, y1: number, additive: boolean, remove = false): void {
    if (!additive && !remove) this.selected.clear();
    const left = Math.min(x0, x1);
    const right = Math.max(x0, x1);
    const top = Math.min(y0, y1);
    const bottom = Math.max(y0, y1);
    for (const r of this.world.regiments) {
      if (r.side !== PLAYER || r.aliveMen === 0) continue;
      if (!this.view.project(r.centreX, heightAtM(r.centreX, r.centreZ) + 1, r.centreZ, this.screen)) continue;
      if (this.screen.x < left || this.screen.x > right || this.screen.y < top || this.screen.y > bottom) continue;
      // Ctrl and a box: the regiments in it come out of the selection.
      if (remove) this.selected.delete(r.id);
      else this.selected.add(r.id);
    }
    if (remove) {
      if (this.selected.size === 0) this.setHint(this.idleHint());
      return;
    }
    if (this.selected.size > 0) {
      this.selectedPlot = NOWHERE;
      this.setHint(this.controls.touchInput ? T.hintArmyTouch : T.hintArmy);
    }
  }

  showBox(x0: number, y0: number, x1: number, y1: number, visible: boolean): void {
    this.hud.selectionBox(x0, y0, x1, y1, visible);
  }

  /**
   * March or run: the selected regiments on the move change pace at once, and the player's next orders
   * go at that pace (two quick clicks always run). Engines keep marching.
   */
  private setPace(run: boolean): void {
    this.runMode = run;
    for (const id of this.selected) {
      const r = this.world.regiments.find((q) => q.id === id);
      if (r && r.order === 'move' && !(run && r.def.engine)) cmdPace(this.world, id, run);
    }
    this.sound.play('click');
    this.hud.toast(run ? T.paceRunNow : T.paceWalkNow);
  }

  order(screenX: number, screenY: number, run: boolean, faceToX: number | null, faceToZ: number | null, queued = false): void {
    run = run || this.runMode;
    // The right button puts down whatever is being placed.
    if (this.tool) {
      this.dropTool();
      return;
    }
    if (this.selected.size === 0 || !this.ground(screenX, screenY, this.hit)) return;
    let ids = [...this.selected];
    // An order without Shift replaces whatever was queued.
    this.queueing = queued;
    if (!queued) for (const id of ids) cmdClearQueue(this.world, id);
    const x = this.hit.x;
    const z = this.hit.z;
    // Any enemy's (on the map of three towns, either computer's).
    let enemy: Regiment | null = null;
    for (const town of this.world.towns) if (town.side !== PLAYER) enemy ??= this.regimentAt(x, z, town.side);
    if (enemy && faceToX === null) {
      this.attackRegiment(enemy.id);
      return;
    }
    // On one of our own watchtowers: the shooters among the chosen go up to man it.
    const ownPlot = this.plotAt(x, z, PLAYER);
    const ownTower = ownPlot >= 0 ? this.world.towns[PLAYER].plots[ownPlot] : null;
    if (ownTower && ownTower.kind === 'tower' && faceToX === null) {
      let result: CommandResult = 'cannotGarrison';
      for (const id of ids) {
        const r = cmdGarrison(this.world, id, ownPlot);
        if (r === 'ok' || result !== 'ok') result = r;
      }
      this.report(result);
      return;
    }
    // On our own wall (not its gate: they go through that): the foot among the chosen go up and stand along it.
    const own = faceToX === null && !queued ? wallCellAt(this.world.nav, x, z) : -1;
    if (own >= 0 && this.world.nav.wallSide[own] === PLAYER && this.world.nav.wallGate[own] !== 1) {
      const foot = ids.filter((id) => {
        const r = findRegiment(this.world, id);
        return r && !r.def.cavalry && !r.def.engine;
      });
      let up = 0;
      for (const id of foot) if (cmdManWall(this.world, id, x, z) === 'ok') up++;
      if (foot.length > 0) {
        this.hud.toast(up > 0 ? T.siege.goingUp : T.siege.noPost, up > 0 ? 'good' : 'bad');
        this.sound.play(up > 0 ? 'click' : 'deny');
      }
      if (foot.length === ids.length) return;
      ids = ids.filter((id) => !foot.includes(id));
    }
    // On an enemy wall: the shooters among the chosen batter it (guns and mortars break it); the others march up.
    const wall = faceToX === null ? wallCellAt(this.world.nav, x, z) : -1;
    if (wall >= 0 && this.world.nav.wallSide[wall] !== PLAYER) {
      // Whoever carries ladders or a ram, and the foot that fights hand to hand, storm it.
      const storming = ids.filter((id) => {
        const r = findRegiment(this.world, id);
        return r && mayCarry(r) && (r.gear || r.def.missileRangeM <= 0);
      });
      let stormed: CommandResult = 'ok';
      for (const id of storming) stormed = cmdStorm(this.world, id, x, z);
      if (storming.length > 0) {
        this.report(stormed);
        if (storming.length === ids.length) return;
        ids = ids.filter((id) => !storming.includes(id));
      }
      const shooters = ids.filter((id) => (findRegiment(this.world, id)?.def.missileRangeM ?? 0) > 0);
      if (shooters.length > 0) {
        let result: CommandResult = 'ok';
        for (const id of shooters) result = cmdBombard(this.world, id, x, z);
        this.report(result);
        if (shooters.length === ids.length) return;
        ids = ids.filter((id) => !shooters.includes(id));
      }
    }
    let foe: Side = COMPUTER;
    let plot = -2;
    for (const town of this.world.towns) {
      if (town.side === PLAYER || town.absent || plot >= -1) continue;
      plot = this.plotAt(x, z, town.side);
      foe = town.side;
    }
    if (plot >= -1 && faceToX === null) {
      let result: CommandResult = 'ok';
      for (const id of ids) result = queued ? cmdQueue(this.world, id, { kind: 'attackBuilding', side: foe, plot }) : cmdAttackBuilding(this.world, id, foe, plot);
      this.report(result);
      return;
    }
    // A march: face the way the player dragged, or the way the troops will travel.
    const kept = this.keptFormation(ids);
    let facing: number;
    const dragged = faceToX !== null && faceToZ !== null && Math.hypot(faceToX - x, faceToZ - z) > 1;
    if (dragged) {
      facing = this.dragFacing(x, z, faceToX as number, faceToZ as number);
    } else {
      let cx = 0;
      let cz = 0;
      let n = 0;
      for (const id of ids) {
        const r = findRegiment(this.world, id);
        if (!r) continue;
        cx += r.centreX;
        cz += r.centreZ;
        n++;
      }
      if (n === 0) return;
      facing = Math.atan2(x - cx / n, z - cz / n);
    }
    // Queued: every regiment gets the place it would take, at the end of its queue.
    if (queued) {
      const spots: number[] = [];
      let result: CommandResult = 'noSuchRegiment';
      if (kept) {
        formationSpots(kept, x, z, facing, spots);
        kept.forEach((p, i) => {
          result = cmdQueue(this.world, p.id, { kind: 'move', x: spots[i * 3] as number, z: spots[i * 3 + 1] as number, facingRad: spots[i * 3 + 2] as number, run });
        });
      } else if (groupLineSpots(this.world, ids, x, z, facing, spots) === 'ok') {
        for (let i = 0; i < spots.length; i += 4) result = cmdQueue(this.world, spots[i] as number, { kind: 'move', x: spots[i + 1] as number, z: spots[i + 2] as number, facingRad: facing, run });
      }
      this.report(result);
      return;
    }
    // A kept formation moves whole, its shape turned to the new facing; otherwise one line.
    if (kept) this.report(cmdMoveFormation(this.world, kept, x, z, facing, run));
    else this.report(cmdMoveGroup(this.world, ids, x, z, facing, run));
  }

  /** Set while an order is being given with Shift (it goes to the queues). */
  private queueing = false;

  /** Space: the battle stops while orders can still be given; again, it goes on. */
  togglePause(): void {
    this.loop.paused = !this.loop.paused;
    this.hud.setPaused(this.loop.paused);
    this.sound.play('click');
  }

  /**
   * The facing a right-button drag sets: the drag is the front, and the line looks to its left side, so a
   * drag to the right on the screen faces away from the camera, a drag to the left towards it. One rule all
   * the way round: sweeping the drag through a full circle turns the facing smoothly through 360°. (It used to
   * pick whichever side looked away from the troops, and flipped by half a circle as the drag crossed them.)
   */
  private dragFacing(x: number, z: number, toX: number, toZ: number): number {
    return dragFacing(x, z, toX, toZ);
  }

  /** The kept formation whose living regiments are exactly the ones selected, if any. */
  private keptFormation(ids: readonly number[]): FormationPlace[] | null {
    for (const places of this.formations.values()) {
      const alive = places.filter((p) => (findRegiment(this.world, p.id)?.aliveMen ?? 0) > 0);
      if (alive.length < 2 || alive.length !== ids.length) continue;
      if (alive.every((p) => ids.includes(p.id))) return alive;
    }
    return null;
  }

  /** Small markers where the selected regiments' queued marches will take them, so the plan can be seen. */
  private showQueues(): boolean {
    for (const id of this.selected) {
      const r = findRegiment(this.world, id);
      if (!r) continue;
      for (const q of r.queue) {
        if (q.kind !== 'move') continue;
        this.tiles.values.push(q.x, q.z, 1.6, 1.6, q.facingRad);
        this.tiles.values.push(q.x + Math.sin(q.facingRad) * 1.8, q.z + Math.cos(q.facingRad) * 1.8, 0.6, 0.6, q.facingRad);
        this.tiles.count += 2;
      }
    }
    this.tiles.allowed = true;
    return this.tiles.count > 0;
  }

  hasSelection(): boolean {
    return this.selected.size > 0 && !this.tool;
  }

  showFacing(x0: number, y0: number, x1: number, y1: number, visible: boolean): void {
    this.facingDrag = visible ? { x0, y0, x1, y1 } : null;
  }

  /** While a right-button drag lays out a line: where each selected regiment would stand, and which way it would look. */
  private previewFacing(): boolean {
    const drag = this.facingDrag;
    if (!drag || this.selected.size === 0) return this.showQueues();
    const start = { x: 0, z: 0 };
    const end = { x: 0, z: 0 };
    if (!this.ground(drag.x0, drag.y0, start) || !this.ground(drag.x1, drag.y1, end) || Math.hypot(end.x - start.x, end.z - start.z) < 1) return false;
    const ids = [...this.selected];
    const facing = this.dragFacing(start.x, start.z, end.x, end.z);
    const kept = this.keptFormation(ids);
    const mark = (px: number, pz: number, frontage: number, look: number): void => {
      this.tiles.values.push(px, pz, Math.max(2, frontage), 1.4, look);
      // A small square ahead of the line: the way it will look.
      this.tiles.values.push(px + Math.sin(look) * 2.2, pz + Math.cos(look) * 2.2, 0.9, 0.9, look);
      this.tiles.count += 2;
    };
    if (kept) {
      formationSpots(kept, start.x, start.z, facing, this.spotScratch);
      kept.forEach((p, i) => {
        const r = findRegiment(this.world, p.id);
        mark(this.spotScratch[i * 3] as number, this.spotScratch[i * 3 + 1] as number, r ? frontageM(r) : 4, this.spotScratch[i * 3 + 2] as number);
      });
    } else if (groupLineSpots(this.world, ids, start.x, start.z, facing, this.spotScratch) === 'ok') {
      for (let i = 0; i < this.spotScratch.length; i += 4) mark(this.spotScratch[i + 1] as number, this.spotScratch[i + 2] as number, this.spotScratch[i + 3] as number, facing);
    }
    this.tiles.allowed = true;
    return this.tiles.count > 0;
  }

  tap(screenX: number, screenY: number, double: boolean): void {
    this.sound.unlock();
    if (!this.ground(screenX, screenY, this.hit)) return;
    if (this.tool?.kind === 'build') {
      // Marked, not built: Yes, No and Turn come up over it (another tap moves it).
      this.pending = { tool: this.tool, x: this.placeX(this.hit.x), z: this.placeZ(this.hit.z) };
      this.sound.play('click');
      return;
    }
    if (this.tool) {
      this.useTool(this.hit.x, this.hit.z, false);
      return;
    }
    const own = this.regimentAt(this.hit.x, this.hit.z, PLAYER);
    // A tap on a regiment already chosen takes it out of the selection (two quick taps still choose all of its kind).
    if (own && this.selected.has(own.id) && !double) {
      this.unselectRegiment(own.id);
      return;
    }
    const ownPlot = this.plotAt(this.hit.x, this.hit.z, PLAYER);
    // With troops selected, a tap anywhere but on one's own troops or town is an order.
    if (this.selected.size > 0 && !own && ownPlot === -2) this.order(screenX, screenY, double, null, null);
    else this.select(screenX, screenY, false);
  }

  /** Whether the map moves when the mouse touches the screen's edge (a setting). */
  setEdgeScroll(on: boolean): void {
    this.controls.edgeScroll = on;
  }

  /** Carries on a saved game: its world replaces this one; selections and tools are put down. */
  loadSaved(world: World): void {
    this.world = world;
    this.selected.clear();
    this.selectedPlot = NOWHERE;
    this.tool = null;
    this.groups.clear();
    this.camera.jumpTo(townX(PLAYER), townZ(PLAYER));
  }

  /** The camera's view, to come back to after the page is loaded again (src/ui/recovery.ts). */
  keptView(): KeptView {
    const { targetX, targetZ, distanceM, yawRad, tiltRad } = this.camera.goal;
    return { targetX, targetZ, distanceM, yawRad, tiltRad };
  }

  showView(view: KeptView): void {
    Object.assign(this.camera.goal, view);
    this.camera.snap();
  }

  /** Regiments kept under keys 1–9, and camera views under F5–F8. */
  private readonly groups = new Map<number, number[]>();
  private readonly views = new Map<number, { targetX: number; targetZ: number; distanceM: number; yawRad: number; tiltRad: number }>();
  private lastGroupKey = { n: -1, atMs: 0 };

  /** Keys 1–9 and F5–F8: keep or call up a group of regiments, or a view. True when the action was one of them. */
  private groupKey(action: Action): boolean {
    const m = /^(setGroup|group|setView|view)(\d)$/.exec(action);
    if (!m) return false;
    const n = Number(m[2]);
    const kind = m[1];
    if (kind === 'setGroup') {
      this.groups.set(n, [...this.selected]);
      // Several regiments: their shape as they stand is kept with the group, and they march in it.
      const places: FormationPlace[] = [];
      captureFormation(this.world, [...this.selected], places);
      if (places.length >= 2) this.formations.set(n, places);
      else this.formations.delete(n);
      this.hud.toast(`${places.length >= 2 ? T.formationKept : T.groupKept} ${n}`, 'plain');
    } else if (kind === 'group') {
      const ids = (this.groups.get(n) ?? []).filter((id) => (findRegiment(this.world, id)?.aliveMen ?? 0) > 0);
      if (ids.length === 0) return true;
      const now = performance.now();
      const again = this.lastGroupKey.n === n && now - this.lastGroupKey.atMs < 400;
      this.lastGroupKey = { n, atMs: now };
      this.selected.clear();
      for (const id of ids) this.selected.add(id);
      this.selectedPlot = NOWHERE;
      this.setHint(this.controls.touchInput ? T.hintArmyTouch : T.hintArmy);
      if (again) {
        // Twice quickly: the camera goes to them.
        let x = 0;
        let z = 0;
        for (const id of ids) {
          const r = findRegiment(this.world, id);
          if (r) {
            x += r.centreX;
            z += r.centreZ;
          }
        }
        this.camera.jumpTo(x / ids.length, z / ids.length);
      }
    } else if (kind === 'setView') {
      this.views.set(n, { ...this.camera.goal });
      this.hud.toast(`${T.viewKept} F${n + 4}`, 'plain');
    } else {
      const v = this.views.get(n);
      if (v) Object.assign(this.camera.goal, v);
    }
    return true;
  }

  /** A double click on a regiment: every regiment of that kind now on the screen. */
  private selectKindOnScreen(kind: Regiment['kind']): void {
    const w = this.view.stage.canvas.clientWidth;
    const h = this.view.stage.canvas.clientHeight;
    const p = { x: 0, y: 0 };
    this.selected.clear();
    for (const r of this.world.regiments) {
      if (r.side !== PLAYER || r.aliveMen === 0 || r.kind !== kind) continue;
      const seen = this.view.project(r.centreX, heightAtM(r.centreX, r.centreZ), r.centreZ, p);
      if (seen && p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h) this.selected.add(r.id);
    }
    this.selectedPlot = NOWHERE;
    this.setHint(this.controls.touchInput ? T.hintArmyTouch : T.hintArmy);
  }

  private lastPick = { id: -1, atMs: 0 };

  press(action: Action): void {
    this.sound.unlock();
    if (this.groupKey(action)) return;
    if (action === 'halt') this.haltSelected();
    else if (action === 'pace') this.setPace(!this.runMode);
    else if (action === 'selectAll') this.selectAll();
    else if (action === 'debug') this.hud.debugVisible = !this.hud.debugVisible;
    else if (action === 'turnBuilding') {
      // A building of the player's that is still going up turns where it stands.
      if (this.tool === null && this.selectedPlot >= 0) this.report(cmdTurnSite(this.world, PLAYER, this.selectedPlot, this.gridOn ? 2 : 1));
      else this.turnTool();
    } else if (action === 'grid') this.toggleGrid();
    else if (action === 'pause') {
      if (this.world.winner === -1) this.togglePause();
    } else if (action === 'road') this.pickTool({ kind: 'road', fromX: 0, fromZ: 0, started: false });
    else if (action === 'cancel') {
      if (this.tool) this.dropTool();
      else if (this.selected.size > 0 || this.selectedPlot !== NOWHERE) {
        this.selected.clear();
        this.selectedPlot = NOWHERE;
        this.setHint(this.idleHint());
      } else {
        this.onMenu?.();
      }
    }
    if (action === 'debug') this.hud.setDebugText('');
  }

  /** Sends the selected regiments against an enemy regiment. */
  private attackRegiment(targetId: number): void {
    const target = findRegiment(this.world, targetId);
    if (!target || target.side === PLAYER || this.selected.size === 0) return;
    let result: CommandResult = 'ok';
    for (const id of this.selected) result = this.queueing ? cmdQueue(this.world, id, { kind: 'attackRegiment', targetId }) : cmdAttackRegiment(this.world, id, targetId);
    this.queueing = false;
    this.report(result);
  }

  private haltSelected(): void {
    for (const id of this.selected) cmdHalt(this.world, id);
    if (this.selected.size > 0) this.sound.play('click');
  }

  private selectAll(): void {
    this.selected.clear();
    for (const r of this.world.regiments) if (r.side === PLAYER && r.aliveMen > 0 && r.state === 'formed') this.selected.add(r.id);
    if (this.selected.size > 0) {
      this.selectedPlot = NOWHERE;
      this.setHint(this.controls.touchInput ? T.hintArmyTouch : T.hintArmy);
    }
  }

  // ---- for the debug contract and the sandbox ------------------------------

  /** Puts the camera somewhere at once. */
  place(x: number, z: number, distanceM: number, yawRad: number): void {
    this.camera.goal.targetX = Math.min(MAP.halfM, Math.max(-MAP.halfM, x));
    this.camera.goal.targetZ = Math.min(MAP.halfM, Math.max(-MAP.halfM, z));
    this.camera.zoomAt(distanceM / this.camera.goal.distanceM, this.camera.goal.targetX, this.camera.goal.targetZ);
    this.camera.goal.yawRad = yawRad;
    this.camera.snap();
  }

  /** Named views for screenshots and benchmarks. */
  spot(name: string): void {
    switch (name) {
      case 'town':
        this.place(townX(PLAYER), townZ(PLAYER), 100, Math.PI / 4);
        break;
      case 'rally':
        this.place(rallyX(PLAYER), rallyZ(PLAYER), 45, Math.PI / 4);
        break;
      case 'field':
        this.place(0, 0, 70, Math.PI / 4);
        break;
      case 'close':
        this.place(0, 0, 28, Math.PI / 4);
        break;
      case 'enemy':
        this.place(townX(COMPUTER), townZ(COMPUTER), 100, Math.PI / 4);
        break;
      case 'overview':
        this.place(0, 0, CAMERA.maxDistanceM, Math.PI / 4);
        break;
      default:
        throw new Error(`unknown spot '${name}'; valid: town rally field close enemy overview`);
    }
  }
}
