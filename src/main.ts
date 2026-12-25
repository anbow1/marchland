import { townX, townZ } from './sim/terrain.ts';
import { LAYOUT, START } from './sim/layout.ts';
import type { GameMode, Goal } from './sim/world.ts';
import { WEATHER_CHOICES, type WeatherChoice } from './sim/weather.ts';
import type { AiCharacter } from './config.ts';
import { loadWorld, saveHeader, saveWorld } from './sim/save.ts';
import { BATTLE_HOURS, FOUNDING_HOUR, MISSION_HOURS } from './render/daylight.ts';
import { loadSettings, readSave, storeSettings, writeSave } from './ui/settings.ts';
import { T } from './ui/strings.ts';
import { Game } from './app/game.ts';
import { GraphicsLostError, WorldView } from './app/worldView.ts';
import { BATTLE, BATTLE_STYLES, type BattleSize, SIM } from './config.ts';
import { armyFromText, armyOf, armyToText, battleTerms } from './sim/battle.ts';
import { cmdAttackRegiment, cmdBuild, cmdBuildGate, cmdBuildRoad, cmdBuildWall } from './sim/commands.ts';
import { doorX, doorZ, KEEP } from './sim/people.ts';
import { cmdManWall, cmdStorm } from './sim/siege.ts';
import { planSite } from './sim/sitePlanner.ts';
import { BUILDING_KINDS, type BuildingKind, COMPUTER, type Difficulty, PLAYER, UNIT_KINDS } from './sim/types.ts';
import { spawnRegiment, stepWorld, type World } from './sim/world.ts';
import { type Quality, qualityOf } from './render/quality.ts';
import { type BattleChoice, Menu } from './ui/menu.ts';
import { Sound } from './ui/sound.ts';
import { startOffline } from './ui/offline.ts';
import { clearLastErrors, errorsThisRun, fallBackToWebGL, lastErrors, reportGraphics, showLastErrors, watchGraphics } from './ui/gfxReport.ts';
import { keepGame, planAfterLoss, readLosses, storeLosses, takeKeptGame } from './ui/recovery.ts';
import { loadProgress, missionWon } from './ui/campaignStore.ts';
import { carryOut, MISSIONS } from './sim/campaign.ts';

// Entry point: menu, loading, game, end screen. URL switches for measuring
// (tools/measure/README.md): `?autostart` skips the menu, `&q=high|low` picks
// the preset, `&debug` exposes `window.__debug`, `&scene=battle|town|siege` starts in
// a prepared situation, `&seed=` fixes the game's random numbers.

interface DebugApi {
  place(view: { x?: number; z?: number; distance?: number; y?: number; yaw?: number }): void;
  spot(name: string): void;
  /** Runs the simulation ahead this many seconds at once (screenshots of a town at work). */
  step(seconds: number): void;
  /** Builds a building of the player's at once, finished (screenshots); the command's answer. */
  build(kind: BuildingKind, x: number, z: number, yawRad?: number): string;
  game: Game;
}

declare global {
  interface Window {
    __ready?: boolean;
    /** The benchmark's table once `?bench` has run. */
    __bench?: string;
    __debug?: DebugApi;
  }
}

// Safari zooms the whole page when two fingers land outside the map (on a panel, between the buttons); the
// page then stays zoomed over the game. It ignores user-scalable=no, but not this.
for (const event of ['gesturestart', 'gesturechange'] as const) document.addEventListener(event, (e) => e.preventDefault());

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud') as HTMLElement;
const menu = new Menu(document.getElementById('ui') as HTMLElement);
const sound = new Sound();
sound.setBase(import.meta.env.BASE_URL);
const autostart = params.has('autostart');
startOffline();
// The last run's errors (kept on the device), to read before this one adds its own: offered as text.
const previousErrors = lastErrors();
watchGraphics();
if (previousErrors && !autostart) {
  const button = document.createElement('button');
  button.className = 'lastErrorsButton';
  button.textContent = T.lastErrors;
  button.addEventListener('click', () => {
    button.remove();
    showLastErrors(document.body, previousErrors);
  });
  document.body.appendChild(button);
}

/** The hour a game begins at: a town in the morning, each mission at its own, a quick battle at any. */
function startHourOf(world: World): number {
  if (world.campaign) return MISSION_HOURS[world.campaign.mission - 1] ?? FOUNDING_HOUR;
  if (world.battle) return BATTLE_HOURS[Math.floor(Math.random() * BATTLE_HOURS.length)] ?? FOUNDING_HOUR;
  return FOUNDING_HOUR;
}

/** The preset the game is loading with, for the message when loading fails. */
let presetInUse: Quality = 'high';

function askedQuality(): Quality | null {
  return qualityOf(params.get('q'));
}

/** Phones and tablets start on Low (Minimal on a weak GPU); a desktop on High (Ultra is the player's own choice). */
function defaultQuality(): Quality {
  if (!matchMedia('(pointer: coarse)').matches) return 'high';
  return weakGpu() ? 'minimal' : 'low';
}

/** Older phone and tablet GPUs that stutter even on Low: Adreno 3xx–5xx, Mali-T and Mali-G5x, PowerVR. */
function weakGpu(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /Adreno \(TM\) [3-5]\d\d|Mali-T|Mali-G5\d|PowerVR/i.test(name);
  } catch {
    return false;
  }
}

/** Prepared situations for screenshots and benchmarks. */
function prepareScene(game: Game, scene: string): void {
  const world = game.world;
  if (scene === 'town' || scene === 'battle') {
    for (const town of world.towns) {
      const side = town.side;
      town.stock.gold = 20000;
      town.stock.wood = 5000;
      town.stock.stone = 5000;
      town.stock.bread = 5000;
      // One of everything (two farms and three houses), where the computer's planner would put it, with roads to the keep.
      for (const kind of [...BUILDING_KINDS, 'farm', 'house', 'house', 'tower'] as const) {
        const site = planSite(world, side, kind);
        if (!site) continue;
        const x = site.x;
        const z = site.z;
        if (cmdBuild(world, side, kind, x, z, site.yawRad) !== 'ok') continue;
        const b = town.plots.find((other) => other !== null && other.x === x && other.z === z);
        if (b) cmdBuildRoad(world, side, doorX(town, town.plots.indexOf(b)), doorZ(town, town.plots.indexOf(b)), doorX(town, KEEP), doorZ(town, KEEP));
      }
      // A stretch of wall across the approach from the enemy, with a gate in the middle.
      const t = side === PLAYER ? 1 : -1;
      const wx = townX(side) + t * 62;
      const wz = townZ(side) - t * 62;
      cmdBuildWall(world, side, wx - 30 * t, wz - 30 * t, wx + 30 * t, wz + 30 * t);
      cmdBuildGate(world, side, wx, wz);
      // Built at once: the scene is for looking at, not for waiting.
      for (const b of town.plots) {
        if (!b) continue;
        b.constructionLeftS = 0;
        b.matWaiting.wood = 0;
        b.matWaiting.stone = 0;
        b.matWaiting.planks = 0;
        b.matDelivered = b.matTotal;
      }
    }
    world.ais = [];
    // Four minutes of town life: people move in, the fields are broken and sown.
    for (let i = 0; i < 240 * 60; i++) stepWorld(world, SIM.stepSeconds);
  }
  if (scene === 'siege') {
    // The enemy's foot at the player's wall: archers and swordsmen up on it, ladders going up, a ram at the gate.
    const wx = townX(PLAYER) + 62;
    const wz = townZ(PLAYER) - 62;
    world.ais = [];
    world.towns[PLAYER].stock.stone = 5000;
    world.towns[PLAYER].stock.wood = 5000;
    const at = (along: number, out: number): [number, number] => [wx + (along + out) * Math.SQRT1_2, wz + (along - out) * Math.SQRT1_2];
    cmdBuildWall(world, PLAYER, ...at(-40, 0), ...at(40, 0));
    cmdBuildGate(world, PLAYER, wx, wz);
    const outward = Math.PI * 0.75;
    for (const [kind, along] of [['archers', -16], ['crossbowmen', 16], ['swordsmen', -30]] as const) {
      const r = spawnRegiment(world, PLAYER, kind, ...at(along, -12), outward);
      cmdManWall(world, r.id, ...at(along, 0));
    }
    for (let i = 0; i < 20 * 60; i++) stepWorld(world, SIM.stepSeconds);
    for (const [kind, along, gear] of [['landsknechts', 0, 'ram'], ['swordsmen', -18, 'ladders'], ['pikemen', 20, 'ladders'], ['crossbowmen', 6, null]] as const) {
      const r = spawnRegiment(world, COMPUTER, kind, ...at(along, gear ? 24 : 40), outward - Math.PI);
      r.gear = gear;
      if (gear) cmdStorm(world, r.id, ...at(along, 0));
    }
    const seconds = Number(params.get('t') ?? 22);
    for (let i = 0; i < seconds * 60; i++) stepWorld(world, SIM.stepSeconds);
    world.events.clear();
  }
  if (scene === 'battle') {
    // A regiment of every kind a side (91 men each) meets in the middle of the field.
    const kinds = UNIT_KINDS;
    const mine: number[] = [];
    const theirs: number[] = [];
    kinds.forEach((kind, i) => {
      const along = (i - (kinds.length - 1) / 2) * 11;
      // The battle line lies across the road between the towns (which runs along x = −z).
      const lx = along * Math.SQRT1_2;
      const lz = along * Math.SQRT1_2;
      mine.push(spawnRegiment(world, PLAYER, kind, lx - 16, lz + 16, Math.PI * 0.75).id);
      theirs.push(spawnRegiment(world, COMPUTER, kind, lx + 16, lz - 16, -Math.PI * 0.25).id);
    });
    mine.forEach((id, i) => {
      cmdAttackRegiment(world, id, theirs[i] as number);
      cmdAttackRegiment(world, theirs[i] as number, id);
    });
    const seconds = Number(params.get('t') ?? 8);
    for (let i = 0; i < seconds * 60; i++) stepWorld(world, SIM.stepSeconds);
    world.events.clear();
    game.spot('field');
  }
}

async function run(): Promise<void> {
  const askedDifficulty = params.get('d');
  let difficulty: Difficulty = askedDifficulty === 'easy' || askedDifficulty === 'hard' ? askedDifficulty : 'normal';
  // The address (measurements, a reload that carries it), else what this device chose last, else a default by device.
  let quality = askedQuality() ?? loadSettings().quality ?? defaultQuality();
  // Back from choosing another place for the keeps (below): straight into the game, and the next reload
  // shows the menu again, on the place chosen.
  const chosenAlready = params.has('go');
  // Back from loading a game saved on another map: load it once the map is laid out.
  let loadSave = params.has('load');
  // Back from a lost picture: the game kept just before the page was loaded again (src/ui/recovery.ts).
  const kept = params.has('recover') ? takeKeptGame() : null;
  if (chosenAlready || loadSave || params.has('recover')) {
    params.delete('go');
    params.delete('load');
    params.delete('recover');
    history.replaceState(null, '', `${location.pathname}?${params.toString()}`);
  }
  // The kind of game and the computer's character: from the menu, or kept in the address across a reload.
  const askedMode = params.get('mode');
  let mode: GameMode = askedMode === 'battle' || askedMode === 'defence' || askedMode === 'tutorial' || askedMode === 'campaign' ? askedMode : 'skirmish';
  // The campaign's mission (its map and keeps come in the address with it).
  let mission = Math.min(MISSIONS.length, Math.max(1, Number(params.get('mission') ?? 1) || 1));
  const askedCharacter = params.get('ai');
  let character: AiCharacter = askedCharacter === 'builder' || askedCharacter === 'raider' ? askedCharacter : 'balanced';
  // The age a skirmish begins in (1–3), kept in the address across a reload.
  /** What a skirmish is played for: kept in the address across a reload, else as chosen last on this device. */
  const askedGoal = params.get('goal');
  let goal: Goal = askedGoal === 'land' || askedGoal === 'keep' ? askedGoal : autostart ? 'keep' : loadSettings().goal;
  let happenings = params.has('events') ? params.get('events') !== 'off' : !autostart && loadSettings().happenings;
  let weather: WeatherChoice = WEATHER_CHOICES.find((w) => w === params.get('weather')) ?? (autostart ? 'clear' : loadSettings().weather);
  let age = Math.min(3, Math.max(1, Number(params.get('age') ?? 1) || 1));
  // The quick battle's size and armies, kept in the address too (a battle once more is a reload).
  const askedSize = params.get('size');
  const battleSize: BattleSize = askedSize === 'small' || askedSize === 'large' || askedSize === 'huge' ? askedSize : 'medium';
  const askedFoe = params.get('foe');
  const askedArmy = armyFromText(params.get('army') ?? '', age, battleTerms(battleSize, age));
  let battle: BattleChoice = {
    size: battleSize,
    army: askedArmy.length > 0 ? askedArmy : armyOf('balanced', age, battleTerms(battleSize, age)),
    foe: BATTLE_STYLES.find((s) => s === askedFoe) ?? 'any',
  };
  const settings = loadSettings();
  sound.setVolume(settings.volume);
  sound.setLevels(settings.ambience, settings.music);
  const savedText = readSave();
  const saved = savedText ? saveHeader(savedText) : null;
  if (!autostart && !chosenAlready && !loadSave && !kept) {
    const choice = await menu.start({ difficulty, quality, start: START, map: LAYOUT, mode, character, goal, weather, happenings, age, mission, battle }, saved, loadProgress());
    difficulty = choice.difficulty;
    // The menu's choice wins over a `q` left in the address by an earlier start (it was ignored before, so
    // Minimal chosen on a tablet still loaded Low or High), and is kept for the next start.
    quality = choice.quality;
    params.set('q', quality);
    history.replaceState(null, '', `${location.pathname}?${params.toString()}`);
    goal = choice.goal;
    if (goal === 'land') params.set('goal', goal);
    else params.delete('goal');
    settings.quality = quality;
    settings.goal = goal;
    weather = choice.weather;
    params.set('weather', weather);
    settings.weather = weather;
    happenings = choice.happenings;
    params.set('events', happenings ? 'on' : 'off');
    settings.happenings = happenings;
    storeSettings(settings);
    mode = choice.mode;
    character = choice.character;
    age = choice.age;
    if (age > 1) params.set('age', String(age));
    else params.delete('age');
    battle = choice.battle;
    for (const key of ['size', 'army', 'foe']) params.delete(key);
    if (mode === 'battle') {
      params.set('mode', mode);
      params.set('size', battle.size);
      params.set('army', armyToText(battle.army));
      params.set('foe', battle.foe);
      params.set('d', difficulty);
    } else if (params.get('mode') === 'battle') params.delete('mode');
    history.replaceState(null, '', `${location.pathname}?${params.toString()}`);
    sound.unlock();
    if (choice.mode === 'campaign' && !choice.load) {
      // A mission: its own map and keeps, laid out on a reload.
      mission = choice.mission ?? 1;
      const def = MISSIONS[mission - 1] ?? MISSIONS[0];
      params.set('start', String(def?.start ?? 0));
      params.set('map', def?.layout ?? 'field');
      params.set('mode', 'campaign');
      params.set('mission', String(mission));
      params.set('d', difficulty);
      params.set('q', quality);
      params.set('go', '1');
      location.search = params.toString();
      return;
    }
    if (choice.load && saved) {
      loadSave = true;
      // A game saved on another map loads after the page is laid out for that map.
      if (saved.start !== START || saved.layout !== LAYOUT) {
        params.set('start', String(saved.start));
        params.set('map', saved.layout);
        params.set('q', quality);
        params.set('load', '1');
        location.search = params.toString();
        return;
      }
    } else if (choice.start !== START || choice.map !== LAYOUT) {
      // The map is laid out from the keeps and the layout when the game loads: load it again with the new choice.
      params.set('start', String(choice.start));
      params.set('map', choice.map);
      params.set('mode', mode);
      params.set('ai', character);
      params.set('d', difficulty);
      params.set('q', quality);
      params.set('go', '1');
      location.search = params.toString();
      return;
    }
  }
  menu.loading(0);
  // A load that never ends (a small tablet out of memory, a shader that hangs): after 90 s, the report.
  const loadWatch = window.setTimeout(() => reportGraphics(document.body, 'loading', true), 90_000);
  const loadStart = performance.now();
  const view = new WorldView(canvas, quality);
  presetInUse = quality;
  await view.load((share) => menu.loading(share));
  const loadedSeconds = (performance.now() - loadStart) / 1000;
  const seedParam = Number(params.get('seed'));
  const game = new Game(view, hudRoot, sound, {
    seed: params.has('seed') && Number.isFinite(seedParam) ? seedParam : Math.floor(performance.now() * 1000) % 2147483647,
    difficulty,
    mode,
    character,
    goal,
    // The tutorial and the campaign's missions are laid out for a clear sky.
    weather: mode === 'tutorial' || mode === 'campaign' ? 'clear' : weather,
    happenings: happenings && (mode === 'skirmish' || mode === 'defence'),
    startAge: mode === 'skirmish' || mode === 'battle' ? age : 1,
    battle: mode === 'battle' ? { size: battle.size, player: battle.army, enemy: armyOf(battle.foe === 'any' ? (BATTLE_STYLES[Math.floor(Math.random() * BATTLE_STYLES.length)] ?? 'balanced') : battle.foe, age, battleTerms(battle.size, age, BATTLE.foeBudget[difficulty])) } : undefined,
    // A mission starts from what the one before it carried out (none when it is played anew from the list).
    campaign: mode === 'campaign' ? { mission, carried: loadProgress().carryInto[mission]?.carried ?? [], gold: loadProgress().carryInto[mission]?.gold ?? 0 } : undefined,
    // Measurements want the full picture at a fixed scale, and no map sliding under a parked cursor.
    governor: !autostart,
    edgeScroll: !autostart,
  });
  const scene = params.get('scene');
  if (scene) prepareScene(game, scene);
  if (kept) {
    game.loadSaved(loadWorld(kept.text));
    game.showView(kept.view);
  } else if (loadSave && savedText) game.loadSaved(loadWorld(savedText));
  // The hour the game began at (daylight.ts): the picture's only, the rules know no clock. Measurements and captures
  // hold the afternoon the materials were tuned in, or the hour asked for.
  view.lightChoice = settings.light;
  view.startHour = startHourOf(game.world);
  const askedHour = Number(params.get('hour'));
  if (params.has('hour') && Number.isFinite(askedHour)) view.fixedHour = askedHour;
  else if (autostart) view.fixedHour = 16;
  // The picture taken away in play: the game is kept, the page loaded again and the game goes on from there.
  view.stage.onLost = () => {
    game.loop.paused = true;
    // Taken while the page slept in the background: the system's doing, not a sign that the graphics are too much.
    const asleep = document.hidden;
    const text = saveWorld(game.world);
    const stored = keepGame(text, game.keptView());
    const plan = asleep ? { losses: readLosses(), quality, stop: false } : planAfterLoss(readLosses(), Date.now(), quality);
    storeLosses(plan.losses);
    const reload = (): void => {
      const header = saveHeader(text);
      params.delete('scene');
      params.set('start', String(header?.start ?? START));
      params.set('map', header?.layout ?? LAYOUT);
      params.set('q', plan.quality);
      if (stored) params.set('recover', '1');
      location.search = params.toString();
    };
    if (plan.stop || !stored) {
      // Never over the player's own save: he is told instead.
      menu.message(stored ? T.gfxLostStop : T.gfxLostGone, [{ label: T.tryAgain, click: reload }]);
      return;
    }
    menu.message(T.gfxLostReload, []);
    // Not while hidden (Safari would take it away again), and after a moment, so the words can be read.
    const go = (): void => {
      if (!document.hidden) window.setTimeout(reload, 1200);
      else document.addEventListener('visibilitychange', go, { once: true });
    };
    go();
  };
  game.setEdgeScroll(settings.edgeScroll && !autostart);
  if (!autostart) game.loop.pace.maxFps = settings.maxFps;
  menu.hide();
  window.clearTimeout(loadWatch);
  document.querySelector('.lastErrorsButton')?.remove();
  // A minute's play without a fault: nothing from earlier runs is worth keeping.
  window.setTimeout(() => {
    if (!errorsThisRun()) clearLastErrors();
  }, 60_000);
  // Graphics errors in the first seconds (shaders refused, a lost context): a report to photograph.
  // `?gfxreport` shows it regardless, to see what a device reports.
  // A WebGPU that refuses our pipelines (an older phone GPU): straight over to WebGL2, kept for next time.
  window.setTimeout(() => {
    if (!fallBackToWebGL(view.stage.backendName)) reportGraphics(document.body, view.stage.backendName, params.has('gfxreport'));
  }, 4000);

  const openMenu = (): void => {
    if (game.world.winner !== -1) return;
    game.loop.paused = true;
    menu.pause(loadedSeconds, {
      graphics: `${T.qualities[quality]} (${view.stage.backendName})`,
      resume: () => {
        game.loop.paused = false;
        menu.hide();
      },
      restart: () => location.reload(),
      save: () => (writeSave(saveWorld(game.world)) ? T.saved : T.saveFailed),
      bench: () => game.benchmark(),
      settings,
      changed: (next) => {
        Object.assign(settings, next);
        storeSettings(settings);
        sound.setVolume(settings.volume);
        sound.setLevels(settings.ambience, settings.music);
        game.setEdgeScroll(settings.edgeScroll);
        view.lightChoice = settings.light;
        game.loop.pace.maxFps = settings.maxFps;
      },
    });
  };
  game.onMenu = openMenu;
  game.onEnd = (winner) => {
    const c = game.world.campaign;
    if (game.world.battle) {
      const open = (go: boolean): void => {
        params.delete('go');
        if (go) params.set('go', '1');
        location.search = params.toString();
      };
      menu.battleEnd(game.world, winner, { again: () => open(true), menu: () => open(false) });
      return;
    }
    if (!c) {
      menu.end(game.world, winner, () => location.reload());
      return;
    }
    const won = winner === PLAYER;
    if (won) {
      const out = carryOut(game.world);
      missionWon(c.mission, c.stars, out.carried, out.gold);
    }
    const nextDef = MISSIONS[c.mission];
    const go = (n: number): void => {
      const def = MISSIONS[n - 1] ?? MISSIONS[0];
      params.set('start', String(def?.start ?? 0));
      params.set('map', def?.layout ?? 'field');
      params.set('mode', 'campaign');
      params.set('mission', String(n));
      params.set('go', '1');
      location.search = params.toString();
    };
    menu.campaignEnd(game.world, c.mission, won, c.stars, {
      next: won && nextDef?.ready ? () => go(nextDef.n) : null,
      retry: () => go(c.mission),
      list: () => {
        params.delete('go');
        params.set('mode', 'campaign');
        location.search = params.toString();
      },
    });
  };
  // The Android back button and a hidden tab pause the game.
  document.addEventListener('visibilitychange', () => {
    sound.sleep(document.hidden);
    if (document.hidden && !autostart && !view.stage.lost) openMenu();
  });
  // After a lost picture the game waits for the player to find his place again.
  if (kept) openMenu();

  if (params.has('debug')) {
    window.__debug = {
      place: (v) => game.place(v.x ?? game.camera.goal.targetX, v.z ?? game.camera.goal.targetZ, v.distance ?? v.y ?? game.camera.goal.distanceM, v.yaw ?? game.camera.goal.yawRad),
      spot: (name) => game.spot(name),
      build: (kind, x, z, yawRad = 0) => {
        const town = game.world.towns[PLAYER];
        const result = cmdBuild(game.world, PLAYER, kind, x, z, yawRad);
        const b = result === 'ok' ? town.plots.find((p) => p !== null && p.x === x && p.z === z) : null;
        if (b) {
          b.constructionLeftS = 0;
          b.matDelivered = b.matTotal;
        }
        return result;
      },
      step: (seconds) => {
        for (let i = 0; i < Math.round(seconds / SIM.stepSeconds); i++) stepWorld(game.world, SIM.stepSeconds);
      },
      game,
    };
  }
  game.loop.start();
  // Ready once the first frames have really been drawn.
  const waitForFrames = (): void => {
    if (game.frames >= 3) window.__ready = true;
    else requestAnimationFrame(waitForFrames);
  };
  requestAnimationFrame(waitForFrames);
  // `?bench`: the benchmark once the game stands (combine with `&scene=battle&q=high|low`); the table in the console,
  // in window.__bench and on screen.
  if (params.has('bench')) {
    const go = (): void => {
      if (!window.__ready) {
        window.setTimeout(go, 200);
        return;
      }
      void game.benchmark().then((table) => {
        console.log(table);
        window.__bench = table;
        game.loop.paused = true;
        menu.benchResult(table, () => {
          game.loop.paused = false;
          menu.hide();
        });
      });
    };
    go();
  }
}

run().catch((err: unknown) => {
  console.error('the game failed to start:', err);
  const again = (quality: Quality | null) => (): void => {
    if (quality) params.set('q', quality);
    location.search = params.toString();
  };
  // Out of memory for the graphics while loading: say so, and offer the lightest.
  if (err instanceof GraphicsLostError) {
    const lighter = presetInUse !== 'minimal' ? [{ label: T.tryVeryLow, click: again('minimal') }] : [];
    menu.message(T.gfxLostLoading, [...lighter, { label: T.tryAgain, click: again(null) }]);
    return;
  }
  const ui = document.getElementById('ui') as HTMLElement;
  ui.style.display = 'flex';
  ui.textContent = `${T.startFailed} ${err instanceof Error ? err.message : String(err)}`;
});
