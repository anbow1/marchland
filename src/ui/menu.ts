import { BUILD } from '../version.ts';
import type { Difficulty, Side } from '../sim/types.ts';
import { PLAYER } from '../sim/types.ts';
import type { World } from '../sim/world.ts';
import { QUALITIES, type Quality, qualityOf } from '../render/quality.ts';
import { offlineText } from './offline.ts';
import { T } from './strings.ts';
import { MAP } from '../config.ts';
import { HEAPS } from '../sim/terrain.ts';
import { type Layout, SKIRMISH_LAYOUTS } from '../sim/layout.ts';
import type { SaveHeader } from '../sim/save.ts';
import { WEATHER_CHOICES, type WeatherChoice } from '../sim/weather.ts';
import type { GameMode, Goal } from '../sim/world.ts';
import type { AiCharacter } from '../config.ts';
import { LIGHT_CHOICES, type LightChoice } from '../render/daylight.ts';
import { FPS_LIMITS, type Settings } from './settings.ts';
import { shell } from './shell.ts';
import { TEAM_CSS } from '../render/palette.ts';
import { MISSIONS } from '../sim/campaign.ts';
import type { CampaignProgress } from './campaignStore.ts';
import { BATTLE_STYLES, type BattleSize, type BattleStyle } from '../config.ts';
import { armyMen, armyOf, armyPrice, battlePrice, battleTerms, fitsArmy, kindsOfAge } from '../sim/battle.ts';
import type { UnitKind } from '../sim/types.ts';
import { UNIT_GLYPH } from './hud.ts';

// The screens over the game: start, loading, pause, and the end.

export interface StartChoice {
  difficulty: Difficulty;
  quality: Quality;
  /** Which of MAP.startSites the keeps stand on, and the lie of the land between them. */
  start: number;
  map: Layout;
  /** What a skirmish is played for. */
  goal: Goal;
  /** The weather of a skirmish, a defence or a quick battle. */
  weather: WeatherChoice;
  /** Caravans and happenings (a skirmish or a defence). */
  happenings: boolean;
  mode: GameMode;
  character: AiCharacter;
  /** The age a skirmish begins in: 1 the middle ages, 2 and 3 the later ones. */
  age: number;
  /** True when the player chose to load the saved game instead. */
  load?: boolean;
  /** The campaign's mission chosen (mode 'campaign'). */
  mission?: number;
  /** The quick battle's armies (mode 'battle'). */
  battle: BattleChoice;
}

export interface BattleChoice {
  size: BattleSize;
  army: UnitKind[];
  foe: BattleStyle | 'any';
}

/** The quick battle's part of the menu: size, age and map, the player's army bought regiment by regiment, the enemy's style. */
function battleHtml(choice: StartChoice): string {
  const b = choice.battle;
  const terms = battleTerms(b.size, choice.age);
  const kinds = kindsOfAge(choice.age);
  const maps = SKIRMISH_LAYOUTS.filter((l) => l !== 'triangle');
  const t = T.battle;
  let list = '';
  for (const kind of kinds) {
    const n = b.army.filter((k) => k === kind).length;
    list += `<div class="buy${n === 0 ? ' none' : ''}" title="${T.units[kind].about} ${T.counters[kind]}"><span class="glyph">${UNIT_GLYPH[kind]}</span><span class="name">${T.units[kind].name}</span><span class="small">${battlePrice(kind, terms.strength)}</span><button data-name="btake" data-value="${kind}" aria-label="${t.fewer}: ${T.units[kind].name}"${n === 0 ? ' disabled' : ''}>−</button><b>${n}</b><button data-name="badd" data-value="${kind}" aria-label="${t.more}: ${T.units[kind].name}"${fitsArmy(b.army, kind, terms) ? '' : ' disabled'}>+</button></div>`;
  }
  return (
    `<p class="small">${t.about}</p>` +
    choiceRow(t.size, 'bsize', offeredSizes(b.size).map((s) => [s, t.sizes[s]] as const), b.size) +
    choiceRow(t.age, 'bage', T.eras.map((name, i) => [String(i + 1), name] as const), String(choice.age)) +
    choiceRow(T.mapLabel, 'bmap', maps.map((l) => [l, T.layouts[l]] as const), choice.map) +
    choiceRow(T.weatherLabel, 'bweather', WEATHER_CHOICES.map((w) => [w, T.weathers[w]] as const), choice.weather) +
    choiceRow(t.foe, 'bfoe', [['any', t.foeAny] as const, ...BATTLE_STYLES.map((s) => [s, t.styles[s]] as const)], b.foe) +
    choiceRow(t.army, 'bstyle', [...BATTLE_STYLES.map((s) => [s, t.styles[s]] as const), ['', t.clear] as const], '-') +
    `<div class="armyList">${list}</div><p class="small">${b.army.length === 0 ? t.empty : `${b.army.length} ${t.regiments} · ${armyMen(b.army, terms.strength)} ${T.men} · ${terms.gold - armyPrice(b.army, terms.strength)} ${t.goldLeft}`}</p>`
  );
}

/** A press in the quick battle's part; the choice changed in place. */
function battlePress(choice: StartChoice, name: string, value: string): void {
  const b = choice.battle;
  if (name === 'bweather') choice.weather = value as WeatherChoice;
  if (name === 'bsize') b.size = value as BattleSize;
  if (name === 'bage') choice.age = Number(value);
  if (name === 'bmap') choice.map = value as Layout;
  if (name === 'bfoe') b.foe = value as BattleStyle | 'any';
  const terms = battleTerms(b.size, choice.age);
  // Another size or age: a ready army for it.
  if (name === 'bsize' || name === 'bage') b.army = armyOf('balanced', choice.age, terms);
  if (name === 'bstyle') b.army = value === '' ? [] : armyOf(value as BattleStyle, choice.age, terms);
  if (name === 'badd' && fitsArmy(b.army, value as UnitKind, terms)) b.army = [...b.army, value as UnitKind];
  if (name === 'btake') {
    const i = b.army.lastIndexOf(value as UnitKind);
    if (i >= 0) b.army = b.army.filter((_, k) => k !== i);
  }
}

/** The campaign's five missions: each with its stars, locked until the one before is won; the chosen one's briefing. */
function campaignHtml(progress: CampaignProgress, chosen: number): string {
  let html = `<div class="missions">`;
  for (const m of MISSIONS) {
    const open = m.ready && m.n <= progress.unlocked;
    const stars = progress.stars[m.n - 1] ?? 0;
    // Mission 1 gives up to three stars (by what the defence cost), the others two.
    const most = m.n === 1 ? 3 : 2;
    const why = !m.ready ? T.missionSoon : m.n > progress.unlocked ? T.missionLocked : '★'.repeat(Math.min(stars, most)) + '☆'.repeat(Math.max(0, most - stars));
    html += `<button class="choice mission${m.n === chosen ? ' on' : ''}${open ? '' : ' off'}" data-name="mission" data-value="${m.n}"${open ? '' : ' disabled'}>${m.n}. ${T.missions[m.n - 1]?.title ?? ''} <span class="small">${why}</span></button>`;
  }
  return `${html}</div><p class="briefing">${T.missions[chosen - 1]?.briefing ?? ''}</p><p class="small">${T.carriedNote}</p>`;
}

/** What the pause menu can do besides going on. */
export interface PauseActions {
  resume(): void;
  restart(): void;
  /** Saves the game; the text it returns is shown under the button. */
  save(): string;
  settings: Settings;
  changed(settings: Settings): void;
  /** The graphics actually loaded, and the renderer: shown under the help. */
  graphics: string;
  /** Runs the benchmark (the menu closes meanwhile); resolves to its table. */
  bench(): Promise<string>;
}

/** The presets the menu offers. Ultra is for a computer: a tablet or a phone is not offered it (unless it is on it already). */
function offeredQualities(now: Quality): Quality[] {
  return QUALITIES.filter((q) => q !== 'ultra' || !onTouch() || now === 'ultra');
}

/** The sizes of quick battle the menu offers: six hundred men on the field are for a computer. */
function offeredSizes(now: BattleSize): BattleSize[] {
  return (['small', 'medium', 'large', 'huge'] as const).filter((s) => s !== 'huge' || !onTouch() || now === 'huge');
}

/** A tablet or a phone. */
const onTouch = (): boolean => matchMedia('(pointer: coarse)').matches;

const LOUDNESS = [['0', '0'], ['0.3', '30%'], ['0.6', '60%'], ['1', '100%']] as const;

/** In the Windows shell only: whether the window fills the screen (shown right once the shell has answered), and the way out. */
const fullScreenRow = (): string => (shell ? choiceRow(T.fullScreenLabel, 'full', [['1', T.on], ['0', T.off]], '') : '');
const quitButton = (): string => (shell ? `<button data-do="quit">${T.quitGame}</button>` : '');

function settingsRows(settings: Settings): string {
  return (
    choiceRow(T.volumeLabel, 'volume', LOUDNESS, String(settings.volume)) +
    choiceRow(T.ambienceLabel, 'ambience', LOUDNESS, String(settings.ambience)) +
    choiceRow(T.musicLabel, 'music', LOUDNESS, String(settings.music)) +
    choiceRow(T.edgeScrollLabel, 'edge', [['1', T.on], ['0', T.off]], settings.edgeScroll ? '1' : '0') +
    choiceRow(T.fpsLabel, 'fps', FPS_LIMITS.map((n) => [String(n), n === 0 ? T.fpsNone : String(n)] as const), String(settings.maxFps)) +
    choiceRow(T.lightLabel, 'light', LIGHT_CHOICES.map((c) => [c, T.lights[c]] as const), settings.light)
  );
}

/** A small map of where the keeps may stand: the three places, the chosen one and the enemy's across it, the mountains and crags. */
function siteMap(chosen: number, layout: Layout): string {
  const px = (v: number): number => ((v + MAP.halfM) / MAP.sizeM) * 150;
  const [sx0, sz0] = MAP.startSites[chosen] as readonly [number, number];
  const len = Math.hypot(sx0, sz0);
  const fx = -sx0 / len;
  const fz = -sz0 / len;
  let svg = `<svg class="siteMap" viewBox="0 0 150 150" width="150" height="150"><rect width="150" height="150" rx="6" fill="${layout === 'forest' ? '#2f4a24' : '#4d6a33'}"/>`;
  if (layout === 'forest') {
    // The two clearings and the ride between them.
    svg += `<line x1="${px(sx0)}" y1="${px(sz0)}" x2="${px(-sx0)}" y2="${px(-sz0)}" stroke="#4d6a33" stroke-width="7" stroke-linecap="round"/>`;
    for (const k of [1, -1]) svg += `<circle cx="${px(k * sx0)}" cy="${px(k * sz0)}" r="${(MAP.forestLayoutClearingM / MAP.sizeM) * 150}" fill="#4d6a33"/>`;
  }
  if (layout === 'river') {
    // The river across the middle (side axis is the forward axis turned a right angle).
    let d = '';
    for (let s = -400; s <= 400; s += 10) {
      const f = MAP.riverBendM * Math.sin((Math.PI * s) / MAP.knollOffsetM);
      const x = -fz * s + fx * f;
      const z = fx * s + fz * f;
      d += `${d ? 'L' : 'M'}${px(x).toFixed(1)} ${px(z).toFixed(1)}`;
    }
    svg += `<path d="${d}" fill="none" stroke="#3f7fa8" stroke-width="4"/>`;
  }
  for (const h of HEAPS) svg += `<circle cx="${px(h.x)}" cy="${px(h.z)}" r="${(h.radiusM / MAP.sizeM) * 150}" fill="#9a9a96" stroke="#5f5f5b"/>`;
  if (layout === 'triangle') {
    // Three keeps a third of a circle apart, the player's to the south; no choice of site.
    for (let side = 0; side < 3; side++) {
      const a = (side * 2 * Math.PI) / 3;
      const x = -Math.sin(a) * MAP.triangleRadiusM;
      const z = Math.cos(a) * MAP.triangleRadiusM;
      svg += `<circle cx="${px(x)}" cy="${px(z)}" r="${side === 0 ? 8 : 7}" fill="${TEAM_CSS[side as 0 | 1 | 2]}" stroke="#1a120c" stroke-width="1.5"/>`;
    }
    return `${svg}</svg>`;
  }
  MAP.startSites.forEach(([x, z], i) => {
    const on = i === chosen;
    if (on) svg += `<circle cx="${px(-x)}" cy="${px(-z)}" r="7" fill="${TEAM_CSS[1]}" stroke="#1a120c" stroke-width="1.5"/>`;
    svg += `<circle cx="${px(x)}" cy="${px(z)}" r="${on ? 8 : 6}" fill="${on ? TEAM_CSS[0] : '#d8d0b8'}" stroke="#1a120c" stroke-width="1.5"/><text x="${px(x)}" y="${px(z) + 3.5}" text-anchor="middle" font-size="9" font-weight="700" fill="${on ? '#fff' : '#1a120c'}">${i + 1}</text>`;
  });
  return `${svg}</svg>`;
}

function helpHtml(): string {
  return `<div class="help"><b>${T.helpTitle}</b>${T.help.map((line) => `<div>${line}</div>`).join('')}</div>`;
}

function choiceRow(label: string, name: string, options: readonly (readonly [string, string])[], chosen: string): string {
  const buttons = options.map(([value, text]) => `<button class="choice${value === chosen ? ' on' : ''}" data-name="${name}" data-value="${value}">${text}</button>`).join('');
  return `<div class="choiceRow"><span>${label}</span>${buttons}</div>`;
}

export class Menu {
  constructor(private readonly root: HTMLElement) {}

  hide(): void {
    this.root.innerHTML = '';
    this.root.style.display = 'none';
  }

  private show(html: string): HTMLElement {
    this.root.style.display = 'flex';
    this.root.innerHTML = `<div class="sheet">${html}</div>`;
    return this.root.firstElementChild as HTMLElement;
  }

  /** The title screen; resolves with the player's choices when they press Play. */
  start(defaults: StartChoice, saved: SaveHeader | null = null, progress: CampaignProgress | null = null): Promise<StartChoice> {
    const choice = { ...defaults, battle: { ...defaults.battle } };
    if (choice.mode === 'battle' && choice.map === 'triangle') choice.map = 'field';
    const playable = MISSIONS.filter((m) => m.ready && m.n <= (progress?.unlocked ?? 1));
    choice.mission ??= (playable[playable.length - 1] ?? MISSIONS[0])?.n ?? 1;
    const campaign = choice.mode === 'campaign';
    const sheet = this.show(
      `<h1>${T.title}</h1><p class="sub">${T.subtitle}</p><p class="offlineState" id="offline-state">${offlineText()}</p>` +
        choiceRow(T.difficultyLabel, 'difficulty', [['easy', T.difficulty.easy], ['normal', T.difficulty.normal], ['hard', T.difficulty.hard]], choice.difficulty) +
        choiceRow(T.quality, 'quality', offeredQualities(choice.quality).map((q) => [q, T.qualities[q]] as const), choice.quality) +
        choiceRow(T.modeLabel, 'mode', (['skirmish', 'battle', 'defence', 'tutorial', 'campaign'] as const).map((m) => [m, T.modes[m]] as const), choice.mode) +
        `<div class="skirmishOnly"${campaign || choice.mode === 'battle' ? ' style="display:none"' : ''}>` +
        choiceRow(T.characterLabel, 'character', (['balanced', 'builder', 'raider'] as const).map((c) => [c, T.characters[c]] as const), choice.character) +
        choiceRow(T.ageLabel, 'age', T.eras.map((name, i) => [String(i + 1), name] as const), String(choice.age)) +
        `<div class="goalRow" title="${T.goalAbout}"${choice.mode === 'skirmish' ? '' : ' style="display:none"'}>${choiceRow(T.goalLabel, 'goal', (['keep', 'land'] as const).map((g) => [g, T.goals[g]] as const), choice.goal)}<p class="small goalAbout"${choice.goal === 'land' ? '' : ' style="display:none"'}>${T.goalAbout}</p></div>` +
        choiceRow(T.weatherLabel, 'weather', WEATHER_CHOICES.map((w) => [w, T.weathers[w]] as const), choice.weather) +
        choiceRow(T.happeningsLabel, 'happenings', [['on', T.happeningsOnOff.on] as const, ['off', T.happeningsOnOff.off] as const], choice.happenings ? 'on' : 'off') +
        choiceRow(T.mapLabel, 'map', SKIRMISH_LAYOUTS.map((l) => [l, T.layouts[l]] as const), choice.map) +
        choiceRow(T.startLabel, 'start', T.startSites.map((name, i) => [String(i), `${i + 1}. ${name}`] as const), String(choice.start)) +
        `<div class="siteMapBox">${siteMap(choice.start, choice.map)}</div></div>` +
        `<div class="campaignBox"${campaign ? '' : ' style="display:none"'}>${progress ? campaignHtml(progress, choice.mission) : ''}</div>` +
        `<div class="battleBox"${choice.mode === 'battle' ? '' : ' style="display:none"'}>${battleHtml(choice)}</div>` +
        `<button class="primary" data-go="1">${T.play}</button>` +
        (saved ? `<button data-load="1">${T.loadGame} <span class="small">(${T.layouts[saved.layout as Layout] ?? saved.layout}, ${Math.floor(saved.timeS / 60)} min)</span></button>` : '') +
        quitButton() +
        `${helpHtml()}<p class="small">${T.version} ${BUILD}</p>`,
    );
    return new Promise((resolve) => {
      sheet.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const name = target.dataset['name'];
        if (target.dataset['do'] === 'quit') shell?.quit();
        if (name === 'difficulty') choice.difficulty = target.dataset['value'] as Difficulty;
        if (name === 'quality') choice.quality = qualityOf(target.dataset['value']) ?? choice.quality;
        if (name === 'start') choice.start = Number(target.dataset['value']);
        if (name === 'map') choice.map = target.dataset['value'] as Layout;
        if (name === 'happenings') choice.happenings = target.dataset['value'] === 'on';
        if (name === 'weather') choice.weather = target.dataset['value'] as WeatherChoice;
        if (name === 'goal') {
          choice.goal = target.dataset['value'] as Goal;
          (sheet.querySelector('.goalAbout') as HTMLElement).style.display = choice.goal === 'land' ? '' : 'none';
        }
        if (name === 'mode') choice.mode = target.dataset['value'] as GameMode;
        if (name === 'character') choice.character = target.dataset['value'] as AiCharacter;
        if (name === 'age') choice.age = Number(target.dataset['value']);
        if (name === 'mode') {
          if (choice.mode === 'battle' && choice.map === 'triangle') choice.map = 'field';
          const shown = { '.skirmishOnly': choice.mode !== 'campaign' && choice.mode !== 'battle', '.campaignBox': choice.mode === 'campaign', '.battleBox': choice.mode === 'battle', '.goalRow': choice.mode === 'skirmish' };
          for (const [box, on] of Object.entries(shown)) (sheet.querySelector(box) as HTMLElement).style.display = on ? '' : 'none';
        }
        const fighting = (): void => {
          (sheet.querySelector('.battleBox') as HTMLElement).innerHTML = battleHtml(choice);
          (sheet.querySelector('[data-go]') as HTMLButtonElement).disabled = choice.mode === 'battle' && choice.battle.army.length === 0;
        };
        if (name && ['bsize', 'bage', 'bmap', 'bweather', 'bfoe', 'bstyle', 'badd', 'btake'].includes(name)) {
          battlePress(choice, name, target.dataset['value'] ?? '');
          fighting();
          return;
        }
        // The age and the map are shared with the other modes' rows: shown there as chosen here.
        if (name === 'mode' || name === 'age' || name === 'map') {
          if (name === 'age') battlePress(choice, 'bage', String(choice.age));
          for (const [row, value] of [['age', String(choice.age)], ['map', choice.map], ['weather', choice.weather]] as const) for (const other of sheet.querySelectorAll<HTMLElement>(`[data-name="${row}"]`)) other.classList.toggle('on', other.dataset['value'] === value);
          (sheet.querySelector('.siteMapBox') as HTMLElement).innerHTML = siteMap(choice.start, choice.map);
          fighting();
        }
        if (name === 'mission' && progress) {
          choice.mission = Number(target.dataset['value']);
          (sheet.querySelector('.campaignBox') as HTMLElement).innerHTML = campaignHtml(progress, choice.mission);
          return;
        }
        if (name === 'start' || name === 'map') (sheet.querySelector('.siteMapBox') as HTMLElement).innerHTML = siteMap(choice.start, choice.map);
        if (name) for (const other of sheet.querySelectorAll(`[data-name="${name}"]`)) other.classList.toggle('on', other === target);
        if (target.dataset['go']) resolve(choice);
        if ((target.closest('[data-load]') as HTMLElement | null)?.dataset['load']) resolve({ ...choice, load: true });
      });
    });
  }

  loading(share: number): void {
    this.show(`<h1>${T.title}</h1><p class="sub">${T.loading}…</p><div class="progress"><i style="width:${Math.round(share * 100)}%"></i></div>`);
  }

  /** A few words over the picture with buttons, each doing its own thing (none: just the words). */
  message(text: string, buttons: readonly { label: string; click: () => void }[]): void {
    const sheet = this.show('<p class="notice"></p>');
    (sheet.querySelector('.notice') as HTMLElement).textContent = text;
    buttons.forEach(({ label, click }, i) => {
      const button = document.createElement('button');
      button.textContent = label;
      if (i === 0) button.className = 'primary';
      button.addEventListener('click', click);
      sheet.appendChild(button);
    });
  }

  pause(loadedSeconds: number, actions: PauseActions): void {
    const settings = { ...actions.settings };
    const sheet = this.show(
      `<h2>${T.paused}</h2><button class="primary" data-do="resume">${T.resume}</button><button data-do="save">${T.saveGame}</button><p class="small saveNote"></p><button data-do="restart">${T.restart}</button><button data-do="bench">${T.benchmark}</button>` +
        settingsRows(settings) +
        fullScreenRow() +
        quitButton() +
        `${helpHtml()}<p class="small">${T.version} ${BUILD} · ${loadedSeconds.toFixed(1)} s · ${T.quality}: ${actions.graphics}</p>`,
    );
    void shell?.isFullScreen().then((full) => sheet.querySelector(`[data-name="full"][data-value="${full ? '1' : '0'}"]`)?.classList.add('on'));
    sheet.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const what = target.dataset['do'];
      if (what === 'resume') actions.resume();
      if (what === 'restart') actions.restart();
      if (what === 'quit') shell?.quit();
      if (what === 'bench') {
        this.hide();
        void actions.bench().then((table) => this.benchResult(table, () => this.pause(loadedSeconds, actions)));
      }
      if (what === 'save') (sheet.querySelector('.saveNote') as HTMLElement).textContent = actions.save();
      const name = target.dataset['name'];
      if (name === 'volume') settings.volume = Number(target.dataset['value']);
      if (name === 'ambience') settings.ambience = Number(target.dataset['value']);
      if (name === 'music') settings.music = Number(target.dataset['value']);
      if (name === 'full') shell?.setFullScreen(target.dataset['value'] === '1');
      if (name === 'fps') settings.maxFps = Number(target.dataset['value']);
      if (name === 'edge') settings.edgeScroll = target.dataset['value'] === '1';
      if (name === 'light') settings.light = target.dataset['value'] as LightChoice;
      if (name) {
        for (const other of sheet.querySelectorAll(`[data-name="${name}"]`)) other.classList.toggle('on', other === target);
        actions.changed({ ...settings });
      }
    });
  }

  /** The benchmark's table, to read (or photograph) and copy. */
  benchResult(table: string, back: () => void): void {
    const sheet = this.show(`<h2>${T.benchmark}</h2><pre class="bench">${table.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre><button class="primary" data-do="back">${T.resume}</button><button data-do="copy">${T.copy}</button>`);
    sheet.addEventListener('click', (e) => {
      const what = (e.target as HTMLElement).dataset['do'];
      if (what === 'back') back();
      if (what === 'copy') void navigator.clipboard?.writeText(table);
    });
  }

  /** The end of a campaign mission: won (its stars, on to the next) or lost (again). */
  campaignEnd(world: World, mission: number, won: boolean, stars: number, actions: { next: (() => void) | null; retry: () => void; list: () => void }): void {
    const minutes = Math.floor(world.timeS / 60);
    const sheet = this.show(
      `<h1 class="${won ? 'won' : 'lost'}">${won ? T.missionWon : T.missionLost}</h1><p class="sub">${T.missionLabel} ${mission}: ${T.missions[mission - 1]?.title ?? ''}</p>` +
        // Mission 1 gives up to three stars, the others two.
        (won ? `<p class="stars">${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, (mission === 1 ? 3 : 2) - stars))}</p>` : '') +
        `<table><tr><td>${T.time}</td><td>${minutes}:${String(Math.floor(world.timeS % 60)).padStart(2, '0')}</td></tr>` +
        `<tr><td>${T.kills}</td><td>${world.kills[0]}</td></tr><tr><td>${T.losses}</td><td>${world.kills[1]}</td></tr></table>` +
        (won && actions.next ? `<button class="primary" data-do="next">${T.missionNext}</button>` : '') +
        `<button${won && actions.next ? '' : ' class="primary"'} data-do="retry">${T.missionRetry}</button><button data-do="list">${T.missionList}</button>` +
        (won ? `<p class="small">${T.carriedNote}</p>` : ''),
    );
    sheet.addEventListener('click', (e) => {
      const what = (e.target as HTMLElement).dataset['do'];
      if (what === 'next') actions.next?.();
      if (what === 'retry') actions.retry();
      if (what === 'list') actions.list();
    });
  }

  /** The end of a quick battle: once more with the same armies, or back to the menu. */
  battleEnd(world: World, winner: Side, actions: { again: () => void; menu: () => void }): void {
    const won = winner === PLAYER;
    const sheet = this.show(
      `<h1 class="${won ? 'won' : 'lost'}">${won ? T.victory : T.defeat}</h1><p class="sub">${won ? T.battle.won : T.battle.lost}</p>` +
        `<table><tr><td>${T.time}</td><td>${Math.floor(world.timeS / 60)}:${String(Math.floor(world.timeS % 60)).padStart(2, '0')}</td></tr>` +
        `<tr><td>${T.kills}</td><td>${world.kills[0]} / ${world.battle?.startMen[1] ?? 0}</td></tr><tr><td>${T.losses}</td><td>${world.kills[1]} / ${world.battle?.startMen[0] ?? 0}</td></tr></table>` +
        `<button class="primary" data-do="again">${T.battle.again}</button><button data-do="menu">${T.battle.toMenu}</button>`,
    );
    sheet.addEventListener('click', (e) => {
      const what = (e.target as HTMLElement).dataset['do'];
      if (what === 'again') actions.again();
      if (what === 'menu') actions.menu();
    });
  }

  end(world: World, winner: Side, onRestart: () => void): void {
    const won = winner === PLAYER;
    const minutes = Math.floor(world.timeS / 60);
    const sheet = this.show(
      `<h1 class="${won ? 'won' : 'lost'}">${won ? T.victory : T.defeat}</h1><p class="sub">${world.wonBy === 'reign' ? (won ? T.reign.won : T.reign.lost) : won ? T.victoryText : T.defeatText}</p>` +
        `<table><tr><td>${T.time}</td><td>${minutes}:${String(Math.floor(world.timeS % 60)).padStart(2, '0')}</td></tr>` +
        `<tr><td>${T.kills}</td><td>${world.kills[0]}</td></tr><tr><td>${T.losses}</td><td>${world.kills[1]}</td></tr></table>` +
        `<button class="primary" data-do="restart">${T.restart}</button>`,
    );
    sheet.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).dataset['do'] === 'restart') onRestart();
    });
  }
}
