import type { BattleSize } from '../config.ts';
import type { Quality } from '../render/quality.ts';
import type { WorkState } from '../sim/economy.ts';
import type { BuildingKind, CommandResult, Difficulty, ResourceId, UnitKind } from '../sim/types.ts';

// Every word the player reads, in Polish and English. The language follows
// `?lang=pl|en`, else the browser. Names are invented or generic (rules §11).

export type Lang = 'pl' | 'en';

interface Strings {
  title: string;
  subtitle: string;
  resources: Record<ResourceId, string>;
  buildings: Record<BuildingKind, { name: string; about: string }>;
  units: Record<UnitKind, { name: string; about: string }>;
  results: Record<Exclude<CommandResult, 'ok'>, string>;
  difficulty: Record<Difficulty, string>;
  keep: string;
  /** The ages (ERAS), and the note on raising the keep into the next one. */
  eras: readonly [string, string, string];
  newAge: string;
  /** The keep's panel. */
  keepAbout: string;
  keepUpgrade: string;
  keepRaising: string;
  keepHp: string;
  keepReach: string;
  barracksUpTo: string;
  keepRaised: string;
  /** A great building raised ({b} its name): by this town, or by an enemy. */
  /** The army's general: where he rides, the button to move him, his fall (ours, theirs). */
  generalHere: string;
  makeGeneral: string;
  makeGeneralTip: string;
  generalFell: string;
  enemyGeneralFell: string;
  greatBuiltMine: string;
  greatBuiltOther: string;
  /** A town entered a new age ({a} its name). */
  ageEnteredMine: string;
  ageEnteredOther: string;
  play: string;
  /** Before the build stamp in the menus. */
  version: string;
  /** March or run (the selected regiments, and the next orders). */
  paceLabel: string;
  paceWalk: string;
  paceRun: string;
  paceTip: string;
  paceWalkNow: string;
  paceRunNow: string;
  runningState: string;
  /** A newer version was fetched for offline play: it starts next time, or now. */
  updateReady: string;
  offlineReady: string;
  offlineLoading: string;
  /** The same in the Windows shell, which has the files in itself. */
  offlineUnpacking: string;
  offlineUpdating: string;
  offlineFailed: string;
  updateNow: string;
  resume: string;
  restart: string;
  paused: string;
  quality: string;
  qualities: Record<Quality, string>;
  difficultyLabel: string;
  /** The start menu's choice of the age a skirmish begins in. */
  ageLabel: string;
  /** The choice of where the keeps stand, and the names of the three places. */
  startLabel: string;
  modeLabel: string;
  modes: Record<'skirmish' | 'battle' | 'defence' | 'tutorial' | 'campaign', string>;
  /** The quick battle: the menu's armies, the line at the top before and during it, its end. */
  battle: {
    about: string;
    size: string;
    sizes: Record<BattleSize, string>;
    age: string;
    army: string;
    styles: Record<'balanced' | 'foot' | 'shot' | 'horse', string>;
    foe: string;
    foeAny: string;
    goldLeft: string;
    regiments: string;
    clear: string;
    empty: string;
    more: string;
    fewer: string;
    deployTitle: string;
    deployHint: string;
    /** The panel's hint during a quick battle. */
    hint: string;
    begin: string;
    beginTip: string;
    ours: string;
    theirs: string;
    won: string;
    lost: string;
    again: string;
    toMenu: string;
  };
  /** The campaign: its five missions, the menu, the line at the top, the end of a mission. */
  missions: { title: string; briefing: string }[];
  campaignTitle: string;
  missionLabel: string;
  missionLocked: string;
  missionSoon: string;
  missionStart: string;
  tributeTitle: string;
  tributeLeft: string;
  tributePay: string;
  tributeTip: string;
  hostComing: string;
  campLeft: string;
  foragersBack: string;
  settlementHis: string;
  settlementTaking: string;
  reliefIn: string;
  reliefHere: string;
  reliefStrikes: string;
  armyGoal: string;
  keepGoal: string;
  raidIn: string;
  raidsOver: string;
  raidComing: string;
  guardLeft: string;
  breachMade: string;
  noBreach: string;
  sallyOut: string;
  buildingsLost: string;
  missionWon: string;
  missionLost: string;
  missionNext: string;
  missionRetry: string;
  missionList: string;
  starsLabel: string;
  carriedNote: string;
  mergeLabel: string;
  mergeTip: string;
  merged: string;
  characterLabel: string;
  characters: Record<'balanced' | 'builder' | 'raider', string>;
  tutorialTitle: string;
  tutorialSteps: string[];
  tutorialDone: string;
  defenceLeft: string;
  wave: string;
  nextWave: string;
  startSites: readonly [string, string, string];
  mapLabel: string;
  goalLabel: string;
  goals: Record<'keep' | 'land', string>;
  goalAbout: string;
  weatherLabel: string;
  /** The menu's choices, and the sky's names on the chip at the top. */
  weathers: Record<'changing' | 'clear' | 'rain' | 'fog' | 'gale', string>;
  weatherAbout: Record<'clear' | 'rain' | 'fog' | 'gale', string>;
  weatherOver: string;
  happeningsLabel: string;
  happeningsOnOff: { on: string; off: string };
  /** What befalls every town at once: its name and what it does. */
  happenings: Record<'harvest' | 'fair' | 'masters' | 'sickness' | 'volunteers' | 'sparks', { name: string; about: string }>;
  caravan: { came: string; ours: string; theirs: string; lost: string; retaken: string; home: string; enemyHome: string; gone: string; tip: string };
  fire: { broke: string; out: string; burns: string; fight: Record<'rain' | 'enemy' | 'well' | 'none', string>; strength: string };
  /** The reign's line at the top (played for the land), its messages and the end's words. */
  reign: { title: string; ours: string; theirs: string; held: string; begun: string; begunFoe: string; ended: string; endedFoe: string; near: string; nearFoe: string; won: string; lost: string };
  /** A computer's town fell in a game of three. */
  townFell: string;
  layouts: Record<'field' | 'river' | 'forest' | 'valley' | 'fortress' | 'triangle', string>;
  loading: string;
  victory: string;
  defeat: string;
  victoryText: string;
  defeatText: string;
  kills: string;
  losses: string;
  time: string;
  army: string;
  level: string;
  build: string;
  upgrade: string;
  demolish: string;
  ruin: string;
  ruinAbout: string;
  rebuild: string;
  rebuildTip: string;
  ruinsRebuilt: string;
  turnSite: string;
  sell: string;
  buy: string;
  marketNote: string;
  pause: string;
  unpause: string;
  recruit: string;
  /** The production screen: its tab, its columns, the list of hold-ups, and the alarms that point at a place. */
  production: string;
  prodStock: string;
  prodMade: string;
  prodNet: string;
  holdUps: string;
  allWorking: string;
  prodYards: string;
  priority: string;
  priorityTip: string;
  kindPriorityTip: string;
  orderHead: string;
  orderTip: string;
  orderArms: string;
  ordered: string;
  pauseTip: string;
  pausedBanner: string;
  fromKeep: string;
  fromBuilding: string;
  orderLess: string;
  orderMore: string;
  orderInf: string;
  transport: string;
  transportTip: string;
  transportLevels: [string, string, string];
  carries: string;
  faster: string;
  transportRaising: string;
  transportRaised: string;
  needsKeepLevel: string;
  buildingsTab: string;
  /** The build tab's groups, and the switches for the resource bar and the banners. */
  buildGroups: Record<'town' | 'food' | 'goods' | 'arms' | 'defence', string>;
  compactBar: string;
  gunOrders: string;
  closeNote: string;
  gfxProblem: string;
  gfxLostReload: string;
  gfxLostLoading: string;
  gfxLostStop: string;
  gfxLostGone: string;
  tryAgain: string;
  tryVeryLow: string;
  startFailed: string;
  lastErrors: string;
  lastErrorsAbout: string;
  copyText: string;
  copied: string;
  listTip: string;
  underConstructionShort: string;
  idleShort: string;
  count: string;
  levels: string;
  inYards: string;
  usesPerMin: string;
  noBuildings: string;
  lacks: string;
  show: string;
  raid: string;
  yardFullAlarm: string;
  noTreesAlarm: string;
  queue: string;
  halt: string;
  selectAll: string;
  unselectAll: string;
  unselectAllTip: string;
  unselectOne: string;
  men: string;
  morale: string;
  fatigue: string;
  underConstruction: string;
  working: string;
  waiting: string;
  pausedBuilding: string;
  maxLevel: string;
  needsBarracksLevel: string;
  needsFoundryLevel: string;
  hintIdle: string;
  hintArmy: string;
  hintArmyTouch: string;
  starving: string;
  fed: string;
  routed: string;
  rallied: string;
  shattered: string;
  enemyRouted: string;
  built: string;
  recruited: string;
  lost: string;
  attackWarning: string;
  state: { hold: string; move: string; attack: string; siege: string; routing: string; fighting: string };
  help: string[];
  groupKept: string;
  formationKept: string;
  ranksLabel: string;
  formationLabel: string;
  formations: { line: string; wedge: string; loose: string };
  stanceLabel: string;
  stances: { normal: string; shields: string; pikeWall: string };
  fireLabel: string;
  fireAtWill: string;
  fireOnOrder: string;
  formationTips: { wedge: string; loose: string; shields: string; pikeWall: string; fire: string };
  saveGame: string;
  /** The button that folds the bottom panel down (and opens it). */
  foldPanel: string;
  confirmYes: string;
  confirmNo: string;
  confirmTurn: string;
  hintConfirmBuild: string;
  turnOneStreet: string;
  /** The benchmark button and its sheet; copy the table. */
  benchmark: string;
  copy: string;
  loadGame: string;
  saved: string;
  saveFailed: string;
  volumeLabel: string;
  ambienceLabel: string;
  musicLabel: string;
  fpsLabel: string;
  fpsNone: string;
  fullScreenLabel: string;
  quitGame: string;
  edgeScrollLabel: string;
  lightLabel: string;
  lights: Record<'passing' | 'morning' | 'noon' | 'afternoon' | 'evening' | 'night', string>;
  on: string;
  off: string;
  viewKept: string;
  /** What each kind of regiment is good and poor against, shown when recruiting. */
  counters: Record<UnitKind, string>;
  helpTitle: string;
  menu: string;
  speed: string;
  makes: string;
  from: string;
  taxes: string;
  rations: string;
  trains: string;
  road: string;
  roadAbout: string;
  people: string;
  free: string;
  residents: string;
  stores: string;
  yard: string;
  fields: string;
  hintBuild: string;
  hintBuildTouch: string;
  grid: string;
  gridTip: string;
  gridOn: string;
  gridOff: string;
  hintRoadStart: string;
  hintRoadEnd: string;
  roadCost: string;
  /** The road while the grid is on: it finds its own way (roadPlan.ts). */
  hintWayStart: string;
  hintWayEnd: string;
  hintWayNearest: string;
  wayThere: string;
  /** The street a building on the grid gets with it, and its note when stone is short. */
  street: string;
  streetLater: string;
  turnLeft: string;
  turnRight: string;
  work: Record<WorkState, string>;
  recruits: string;
  rearm: string;
  rearmed: string;
  rearmingState: string;
  builtCount: string;
  marketLevelNote: string;
  /** What the next level of a building brings ({a} now, {b} then). */
  gain: { next: string; pace: string; residents: string; strips: string; units: string; market: string; morale: string; reach: string; tower: string; storehouse: string; gold: string; workshops: string; hp: string };
  risingCount: string;
  limberingState: string;
  unlimberingState: string;
  reinforce: string;
  reinforceTip: string;
  reinforced: string;
  reinforcingState: string;
  ranks3: [string, string, string];
  rankTip: string;
  captain: string;
  noCaptain: string;
  captainFell: string;
  promoted: string;
  unpaid: string;
  paid: string;
  payTip: string;
  atKeep: string;
  wall: string;
  wallAbout: string;
  hintWallStart: string;
  hintWallEnd: string;
  gate: string;
  gateAbout: string;
  hintGate: string;
  hintGateAlone: string;
  garrison: string;
  ungarrison: string;
  garrisoned: string;
  wallBroken: string;
  /** The places in the middle: names, and what is said when one changes hands. */
  points: Record<'mine' | 'quarry' | 'village', string>;
  pointAbout: string;
  pointTaken: string;
  pointLost: string;
  nobodys: string;
  taking: string;
  /** A siege on foot: what a regiment carries, men on the wall. */
  siege: {
    label: string;
    ladders: string;
    laddersTip: string;
    ram: string;
    ramTip: string;
    drop: string;
    dropTip: string;
    making: string;
    withLadders: string;
    withRam: string;
    raising: string;
    ramming: string;
    onWall: string;
    ready: string;
    laddersUp: string;
    enemyLadders: string;
    laddersDown: string;
    goingUp: string;
    noPost: string;
    ownWall: string;
    enemyWall: string;
    gate: string;
  };
  hover: { stone: string; ore: string; forest: string; lake: string; mountain: string; crag: string; enemy: string; yours: string };
}

const pl: Strings = {
  title: 'Marchland',
  subtitle: 'Średniowieczna strategia: miasto, szyki, bitwa',
  resources: { gold: 'Złoto', wood: 'Drewno', planks: 'Deski', stone: 'Kamień', grain: 'Zboże', flour: 'Mąka', grapes: 'Winogrona', wine: 'Wino', ale: 'Piwo', bread: 'Chleb', fish: 'Ryby', meat: 'Mięso', sausage: 'Kiełbasy', hide: 'Skóry', leatherArmor: 'Zbroje sk.', ironOre: 'Ruda', iron: 'Żelazo', weapon: 'Broń', mailArmor: 'Kolczugi', bow: 'Łuki', horse: 'Konie', musket: 'Muszkiety', powder: 'Proch' },
  buildings: {
    house: { name: 'Chata', about: 'Tu mieszkają ludzie: pracownicy, tragarze, budowniczowie i rekruci. Najedzeni płacą podatek.' },
    gunsmith: { name: 'Rusznikarnia', about: 'Druga epoka (zamek 4): wierci lufy i osadza łoża: muszkiet z żelaza i drewna.' },
    powderMill: { name: 'Prochownia', about: 'Druga epoka (zamek 4): miele węgiel drzewny i saletrę w proch (z drewna i kamienia).' },
    cathedral: { name: 'Katedra', about: 'Wielka budowla średniowiecza (zamek 3, jedna na miasto): wszystkie oddziały walczą z większym sercem (+8 morale), a domy zapełniają się szybciej.' },
    townHall: { name: 'Ratusz', about: 'Wielka budowla wczesnej nowożytności (zamek 4, jedna na miasto): miasto płaci o 25% więcej złota.' },
    manufactory: { name: 'Manufaktura', about: 'Wielka budowla XIX wieku (zamek 5, jedna na miasto): każdy warsztat pracuje o 20% szybciej.' },
    foundry: { name: 'Ludwisarnia', about: 'Odlewa działa z żelaza: armaty (poziom 1) i moździerze (poziom 2). Obsługa przychodzi z miasta jak rekruci.' },
    tavern: { name: 'Karczma', about: 'Karczmarz sprzedaje piwo z browaru: złoto poza podatkiem (1 piwo → 2 złota).' },
    chapel: { name: 'Kaplica', about: 'Dopóki stoi, każdy oddział strony walczy z większym sercem (+6 morale).' },
    well: { name: 'Studnia', about: 'Gasi pożary w promieniu 40 m, a do chat w tym zasięgu nowi ludzie wprowadzają się o czwartą część szybciej.' },
    brewery: { name: 'Browar', about: 'Warzy piwo ze zboża (2 zboża → 2 piwa) dla karczmy.' },
    market: { name: 'Targ', about: 'Sprzedaje nadwyżki za złoto i kupuje braki — drogo: sprzedaż za 60% wartości, zakup za 160%. Wyjście z zatoru, nie sposób na bogactwo.' },
    storehouse: { name: 'Skład', about: 'Drugi magazyn miasta: tragarze odnoszą towary do najbliższego magazynu i stamtąd je biorą. Postaw przy oddalonej wsi.' },
    sawmill: { name: 'Tartak', about: 'Tnie kłody na deski. Deski idą na wyższe poziomy budynków (połowa drewna).' },
    forester: { name: 'Leśnik', about: 'Doogląda młodego lasu wokół chaty: sadzi przy pniakach i pielęgnuje sadzonki, które rosną szybciej. Musi stać przy lesie.' },
    hunter: { name: 'Myśliwy', about: 'Poluje w lesie: mięso i skóry, zanim stać cię na chlewnię. Musi stać przy lesie.' },
    woodcutter: { name: 'Drwal', about: 'Drewno na budowę, do kuźni i dla łuczarza. Musi stać przy lesie.' },
    quarry: { name: 'Kamieniołom', about: 'Kamień na murowane budynki i drogi. Musi stać przy skale.' },
    farm: { name: 'Zagroda', about: 'Rolnik orze, sieje i żnie pasy pola za zagrodą. Zboże: na chleb, dla trzody i dla koni. Potrzebuje wolnej ziemi za plecami.' },
    fisher: { name: 'Rybak', about: 'Łowi ryby w jeziorze. Ryba to jedna racja. Musi stać nad wodą.' },
    windmill: { name: 'Młyn', about: 'Wiatrak miele zboże na mąkę dla piekarni. Skrzydła kręcą się, gdy pracuje.' },
    bakery: { name: 'Piekarnia', about: 'Piecze chleb z mąki. Bochenek to jedna racja.' },
    vineyard: { name: 'Winnica', about: 'Winiarz sadzi krzewy w rzędach za domem: raz posadzone rodzą winogrona co sezon. Zajmuje teren jak pola zagrody.' },
    winery: { name: 'Winiarnia', about: 'Tłoczy wino z winogron. Chata z winem płaci wyższy podatek i szybciej się zaludnia.' },
    pigFarm: { name: 'Chlewnia', about: 'Trzoda zjada zboże, daje mięso i skóry.' },
    butcher: { name: 'Masarnia', about: 'Robi kiełbasy z mięsa. Kiełbasa to dwie racje.' },
    tannery: { name: 'Garbarnia', about: 'Szyje ze skór zbroje dla pikinierów, strzelców i lekkiej jazdy.' },
    ironMine: { name: 'Kopalnia', about: 'Ruda żelaza dla huty. Musi stać przy rudonośnej skale.' },
    smelter: { name: 'Huta', about: 'Wytapia żelazo z rudy w dymarce, paląc drewno.' },
    smithy: { name: 'Kuźnia', about: 'Kuje broń z żelaza, pali drewnem.' },
    armourer: { name: 'Płatnerz', about: 'Kolczugi i półzbroje dla mieczników, lancknechtów i rycerstwa.' },
    fletcher: { name: 'Łuczarz', about: 'Łuki i kusze z drewna.' },
    stable: { name: 'Stajnia', about: 'Hoduje konie; karmi je zbożem.' },
    tower: { name: 'Wieża strażnicza', about: 'Kamienna wieża na najwyżej 4 łuczników albo kuszników: strzelają z góry dalej niż z ziemi. Zaznacz strzelców i kliknij wieżę prawym przyciskiem. Można ją postawić wszędzie, np. przy dalekiej kopalni.' },
    barracks: { name: 'Koszary', about: 'Wezwani mieszkańcy biorą tu ekwipunek i stają w szyku. Wyższy poziom to lepsze oddziały.' },
  },
  units: {
    militia: { name: 'Milicja', about: 'Mieszczanie z włócznią i drewnianą tarczą, bez zbroi. Werbowani w zamku, zanim staną koszary. Tylko do obrony miasta i okolic; po przezbrojeniu przy koszarach — wojsko do ataku.' },
    pikemen: { name: 'Pikinierzy', about: 'Skórzana zbroja, pika i mała tarcza. Stojąc w szyku, zatrzymują szarżę jazdy; od strzał chroni ich niewiele.' },
    archers: { name: 'Łucznicy', about: 'Skórzana zbroja i łuk: strzelają na 80 m. W zwarciu giną.' },
    swordsmen: { name: 'Miecznicy', about: 'Ciężkozbrojni: pełna zbroja, miecz i tarcza. Wygrywają prostą walkę piechoty i znoszą ostrzał.' },
    landsknechts: { name: 'Lancknechci', about: 'Ciężcy pikinierzy: pięciometrowa pika w obu rękach, półzbroja i duża tarcza na przedramieniu. Sięgają dalej niż każda piechota, zatrzymują konie i znoszą strzały; stają w ścianie tarcz.' },
    crossbowmen: { name: 'Kusznicy', about: 'Skórzana zbroja i kusza: wolno napinają, strzelają płasko na 70 m; bełt przebija zbroję.' },
    lightCavalry: { name: 'Lekka jazda', about: 'Skórzana zbroja, włócznia, miecz i tarcza na szybkim koniu. Na łuczników, machiny i w pościg; nie na piki.' },
    heavyCavalry: { name: 'Rycerze', about: 'Ciężkozbrojni rycerze: kopia do szarży, która łamie szyk, potem miecz i tarcza.' },
    cannon: { name: 'Armaty', about: 'Dwa działa z ludwisarni. Kula na 120 m przebija każdą zbroję i wybija dziury w murach; z bliska bezbronne.' },
    musketeers: { name: 'Muszkieterowie', about: 'Druga epoka (koszary 4): skórzany kaftan i muszkiet. Kula przebija zbroję na 80 m; ładowanie 12 s, ogień salwami szeregami, a strzał idzie szeroko.' },
    cuirassiers: { name: 'Kirasjerzy', about: 'Druga epoka (koszary 4): ciężka jazda w kirysie i hełmie, z pałaszem i pistoletami; szarża wciąż łamie szyk.' },
    dragoons: { name: 'Dragoni', about: 'Druga epoka (koszary 4): muszkieterowie na koniach: dojeżdżają szybko i strzelają z siodła na 60 m.' },
    lineInfantry: { name: 'Piechota liniowa', about: 'Trzecia epoka (koszary 5): mundur bez zbroi, karabin skałkowy z bagnetem; ładuje w 14 s, strzela na 90 m, bagnet trzyma jazdę.' },
    riflemen: { name: 'Strzelcy', about: 'Trzecia epoka (koszary 5): gwintowany karabin, celny na 130 m, wolno ładowany. Na oficerów i obsługi dział.' },
    hussars: { name: 'Huzarzy', about: 'Trzecia epoka (koszary 5): najszybsza jazda, szabla; zagony i pościg.' },
    mortar: { name: 'Moździerz', about: 'Ciężka kula stromym torem na 150 m: rozbija szyk, burzy mury, wieże i zamek. Nie strzela bliżej niż 40 m.' },
    falconets: { name: 'Falkonety', about: 'Lekkie działa epoki 2 (ludwisarnia poz. 4): tanie, szybkie w marszu, kula na 110 m, ładowanie 7 s.' },
    culverins: { name: 'Kolubryny', about: 'Ciężkie działa epoki 2 (ludwisarnia poz. 4): drogie i powolne, ale sięgają 170 m i kruszą mury.' },
    horseGuns: { name: 'Działa konne', about: 'Lekkie działa epoki 3 (ludwisarnia poz. 5): galopują z jazdą, tanie, kula na 140 m, ładowanie 6 s.' },
    fieldGuns: { name: 'Armaty polowe', about: 'Ciężka bateria epoki 3 (ludwisarnia poz. 5): najdalszy strzał (210 m), kula toczy się przez kolumnę; droga i wolna.' },
  },
  results: {
    cannotAfford: 'Za mało zasobów.',
    tooFar: 'Za daleko: buduj w zasięgu zamku albo do 70 m od własnego budynku (także w budowie).',
    offMap: 'Poza mapą: za ciemniejszą granicą terenu budować nie wolno.',
    apart: 'Za daleko od siebie: łączone oddziały muszą stać najwyżej 30 m od siebie.',
    needsWoods: 'Leśnik i myśliwy muszą stać przy lesie: najwyżej 40 m od jego skraju.',
    blocked: 'Miejsce jest zajęte albo zalane.',
    tooSteep: 'Teren jest zbyt stromy.',
    needsForest: 'Drwal musi stać przy lesie, z co najmniej 20 dorosłymi drzewami w zasięgu.',
    needsWater: 'Rybak musi stać nad jeziorem.',
    needsStone: 'Kamieniołom musi stać przy skale.',
    needsOre: 'Kopalnia musi stać przy rudonośnej skale.',
    needsLand: 'Za zagrodą brakuje wolnej ziemi na pola.',
    townFull: 'Miasto ma już komplet budynków.',
    noPeople: 'Brak wolnych ludzi: zbuduj chaty albo poczekaj na mieszkańców.',
    plotEmpty: 'Tu nic nie stoi.',
    alreadyBuilt: 'Obrócić można tylko budynek w budowie.',
    maxLevel: 'To już najwyższy poziom.',
    underConstruction: 'Budowa jeszcze trwa.',
    needsBarracks: 'Potrzebne koszary wyższego poziomu.',
    needsFoundry: 'Potrzebna ludwisarnia (moździerz: poziom 2).',
    needsMarket: 'Potrzebny targ.',
    armyFull: 'Armia w komplecie: 100 ludzi.',
    queueFull: 'Kolejka werbunku jest pełna.',
    noSuchRegiment: 'Nie ma takiego oddziału.',
    routing: 'Ten oddział ucieka i nie słucha rozkazów.',
    cannotRearm: 'Tego oddziału nie da się tak przezbroić.',
    notAtBarracks: 'Oddział musi stać przy własnych koszarach (pospolite ruszenie: przy zamku).',
    inCombat: 'Oddział walczy: poczekaj, aż walka ucichnie.',
    fullStrength: 'Oddział ma pełny skład.',
    reinforcing: 'Uzupełnienie już idzie.',
    rearming: 'Oddział jest właśnie przezbrajany.',
    cannotGarrison: 'Wieżę obsadzają tylko strzelcy: łucznicy, kusznicy, muszkieterowie, strzelcy (jeden rodzaj naraz; nowi zmieniają poprzednich).',
    towerFull: 'Wieża ma już pełną załogę.',
    notThisUnit: 'Ten oddział tego nie umie.',
    needsKeep: 'Najpierw rozbuduj zamek: koszary, budynki nowej epoki i ich wyższe poziomy wymagają odpowiedniego poziomu zamku.',
    onlyOne: 'Takie miasto ma już tę wielką budowlę: jedna na miasto.',
    needsWall: 'Tu brama nie stanie: wskaż własny mur (prosty odcinek) albo wolny teren bez budynków i wody.',
    defenceOnly: 'Milicja broni tylko miasta i okolic. Przezbrój ją przy koszarach, żeby ruszyła dalej.',
    gameOver: 'Gra skończona.',
  },
  difficulty: { easy: 'Łatwy', normal: 'Normalny', hard: 'Trudny' },
  keep: 'Zamek',
  eras: ['Średniowiecze', 'Wczesna nowożytność', 'XIX wiek'],
  newAge: 'nowa epoka',
  keepAbout: 'Serce miasta: skład, łucznicy na murach. Wyższy poziom: dalszy zasięg budowy, mocniejsze mury, szybsze strzały i wyższe koszary.',
  keepUpgrade: 'Rozbuduj zamek',
  keepRaising: 'Rozbudowa',
  keepHp: 'wytrzymałość',
  keepReach: 'zasięg budowy',
  barracksUpTo: 'koszary do poziomu',
  keepRaised: 'Zamek rozbudowany!',
  generalHere: 'Wódz jedzie z tym oddziałem: +6 morale oddziałom do 45 m.',
  makeGeneral: 'Wódz tutaj',
  makeGeneralTip: 'Wódz armii jedzie z tym oddziałem: oddziały do 45 m od niego walczą z większym sercem. Gdy ten oddział ucieknie albo zginie, cała armia traci serce.',
  generalFell: 'Wódz poległ! Cała armia traci serce.',
  enemyGeneralFell: 'Wódz wroga poległ!',
  greatBuiltMine: 'Wzniesiono wielką budowlę: {b}!',
  greatBuiltOther: 'Wróg wznosi wielką budowlę: {b}',
  ageEnteredMine: 'Nowa epoka: {a}!',
  ageEnteredOther: 'Wróg wchodzi w nową epokę: {a}',
  play: 'Graj',
  version: 'Wersja',
  resume: 'Wróć do gry',
  restart: 'Nowa gra',
  paused: 'Pauza',
  quality: 'Grafika',
  qualities: { ultra: 'Ultra (mocny PC)', high: 'Wysoka', low: 'Niska', minimal: 'Bardzo niska' },
  difficultyLabel: 'Przeciwnik',
  ageLabel: 'Epoka na start',
  startLabel: 'Zamek',
  modeLabel: 'Tryb',
  modes: { skirmish: 'Potyczka', battle: 'Szybka bitwa', defence: 'Obrona', tutorial: 'Samouczek', campaign: 'Kampania' },
  battle: {
    about: 'Bez miasta i budowania: dwie armie, ustawienie i walka. Trwa kilka minut.',
    size: 'Wielkość',
    sizes: { small: 'Mała', medium: 'Średnia', large: 'Duża', huge: 'Ogromna' },
    age: 'Epoka',
    army: 'Twoja armia',
    styles: { balanced: 'Mieszana', foot: 'Piechota', shot: 'Strzelcy', horse: 'Jazda' },
    foe: 'Armia wroga',
    foeAny: 'Losowa',
    goldLeft: 'zostało złota',
    regiments: 'oddziałów',
    clear: 'Wyczyść',
    empty: 'Dodaj choć jeden oddział.',
    more: 'Dodaj',
    fewer: 'Zabierz',
    deployTitle: 'Ustaw wojska',
    deployHint: 'Zaznacz oddziały i wskaż im miejsce po swojej stronie pola: staną tam od razu. Rozkaz ataku wykonają na znak.',
    hint: 'Kliknij oddział, żeby wydać rozkaz. Spacja zatrzymuje walkę, rozkazy można dawać dalej.',
    begin: 'Do boju!',
    beginTip: 'Zaczyna bitwę. Zegar rusza, wróg też.',
    ours: 'Twoi',
    theirs: 'Wróg',
    won: 'Pole jest twoje: żaden oddział wroga nie stoi już w szyku.',
    lost: 'Wróg utrzymał pole: twoja armia rozbita.',
    again: 'Jeszcze raz',
    toMenu: 'Menu',
  },
  missions: [
    {
      title: 'Trybut',
      briefing:
        'Najeźdźca stanął obozem za rzeką: dwustu ludzi, ciężka jazda, miecznicy, lancknechci i kusznicy. Żąda trybutu: 600 złota, 200 chleba i 40 sztuk broni w ciągu 30 minut. Zapłać, a odejdzie. Jeśli nie zapłacisz, uderzy na miasto. Obronisz je za murem z wieżami obsadzonymi kusznikami, z kusznikami, moździerzami i działem za plecami piechoty: z trudem i kosztem strat. W otwartym polu potrzeba armii równej jego. Wygrywasz, gdy wszystkie jego oddziały uciekają przez 3 minuty. Broń trzeba zamówić w zakładce Produkcja, bo kuźnia czeka na zamówienie. Trybut wpłacasz przyciskiem na pasku u góry. Druga gwiazdka: w chwili zapłaty masz co najmniej 4 oddziały.',
    },
    {
      title: 'Obóz za rzeką',
      briefing:
        'Najeźdźca wziął trybut i nie odszedł, ale rozpuścił ludzi po wsiach. W obozie zostały trzy oddziały, dwa zagony grabią wioski po obu stronach i co pięć minut jeden z nich wraca do obozu. Przejdź rzekę brodem i rozbij ich, zanim się zbiorą. Wygrana: nie zostaje żaden oddział wroga. Druga gwiazdka: straty poniżej 30 %.',
    },
    {
      title: 'Odbicie osady',
      briefing:
        'W czasie wojny wróg zajął Twoją osadę: wieś w środku doliny. Trzymają ją cztery pełne oddziały (miecznicy, pikinierzy, lancknechci, kusznicy), a przed wsią stoi wieża strażnicza z czterema kusznikami. Zbierz wojsko i odbij ją: osada jest Twoja, gdy Twój oddział stoi 20 s na rynku, a w promieniu 30 m nie ma wroga. W 12. minucie od skraju mapy nadejdzie odsiecz: ciężka jazda, miecznicy i kusznicy. Jeśli zastanie osadę w rękach swoich, po 3 minutach wszyscy ruszą na Twoje miasto. Druga gwiazdka: osada odbita przed nadejściem odsieczy.',
    },
    {
      title: 'Odbudowa i wielka armia',
      briefing:
        'Osada jest znów Twoja, a jej targ płaci złotem i zbożem. Rozbuduj miasto i wystaw wielką armię: co najmniej 160 ludzi w 10 oddziałach (koszary uzupełniają oddział do 20, dwa oddziały tego rodzaju można połączyć) i zamek na poziomie 3. Wróg nie odpuszcza: w 8., 16. i 24. minucie przychodzą zagony, coraz silniejsze, i idą na zamek. Druga gwiazdka: wróg nie zburzy ani jednego budynku.',
    },
    {
      title: 'Twierdza',
      briefing:
        'Czas zakończyć tę wojnę pod murami jego zamku. Twierdza stoi na płaskowyżu: dwa pierścienie murów dwa razy twardszych od Twoich, 12 wież z kusznikami, brama zewnętrzna od Twojej strony, wewnętrzna z boku. Między murami stoi załoga, przy bramie oddział wypadowy, a na dziedzińcu przed donżonem gwardia pana zamku: dwa oddziały ciężkiej jazdy. Masz armię z poprzedniej misji, dwa działa i dwa moździerze oraz koszary z ludwisarnią w obozie. Moździerze robią wyłomy w murach, działa łamią bramy. Gdy działa podejdą pod bramę, wyjdzie wypad, a w 15. minucie od tyłu nadejdzie odsiecz. Wygrana: gwardia na dziedzińcu rozbita. Przegrana: padnie obóz albo przez minutę nie masz żadnego oddziału. Druga gwiazdka: wyłom w ciągu 10 minut i żadne działo nie stracone.',
    },
    {
      title: 'Bastion',
      briefing:
        'Lata później, w nowej epoce: jego syn odbudował twierdzę na płaskowyżu po nowemu — mury obłożone ziemią pod działa, trzy razy twardsze od Twoich, na wieżach muszkieterowie, w obu dziedzińcach muszkieterowie i pikinierzy, przy bramie kirasjerzy i dragoni gotowi do wypadu na Twoje działa, w wewnętrznym dziedzińcu jego gwardia kirasjerów. Masz miasto epoki 2: rusznikarnię, prochownię, targ, koszary i ludwisarnię na poziomie 4, muszkiety i proch w składzie, a pod miastem dwie kolubryny i dwa falkonety. Zrób wyłom, wejdź przez dwa pierścienie i rozbij gwardię w wewnętrznym dziedzińcu. Po 15 minutach przychodzi mu odsiecz z tyłu. Druga gwiazdka: wyłom w 10 minut i żadne działo nie stracone.',
    },
  ],
  campaignTitle: 'Kampania',
  missionLabel: 'Misja',
  missionLocked: 'najpierw wygraj poprzednią',
  missionSoon: 'wkrótce',
  missionStart: 'Do boju',
  tributeTitle: 'Trybut',
  tributeLeft: 'zostało',
  tributePay: 'Zapłać trybut',
  tributeTip: 'Wpłać trybut, gdy wszystko leży w zamku.',
  hostComing: 'Najeźdźca nadciąga! Jego armii nie zatrzymasz w polu: broń zamku.',
  campLeft: 'oddziały wroga',
  foragersBack: 'następny zagon wraca za',
  settlementHis: 'osada w rękach wroga',
  settlementTaking: 'zajmujesz osadę',
  reliefIn: 'odsiecz za',
  reliefHere: 'Odsiecz wroga nadciąga od skraju mapy!',
  reliefStrikes: 'wróg rusza na miasto',
  armyGoal: 'wojsko',
  keepGoal: 'zamek',
  raidIn: 'zagon za',
  raidsOver: 'zagony odparte',
  raidComing: 'Zagon wroga idzie na miasto!',
  guardLeft: 'gwardia',
  breachMade: 'wyłom',
  noBreach: 'mury całe',
  sallyOut: 'Wypad z bramy! Idą na Twoje działa.',
  buildingsLost: 'zburzone budynki',
  missionWon: 'Misja wygrana',
  missionLost: 'Misja przegrana',
  missionNext: 'Następna misja',
  missionRetry: 'Spróbuj jeszcze raz',
  missionList: 'Lista misji',
  starsLabel: 'Gwiazdki',
  carriedNote: 'Do następnej misji idzie najwyżej 8 najsilniejszych oddziałów i połowa złota (do 800).',
  mergeLabel: 'Połącz',
  mergeTip: 'Łączy zaznaczone oddziały tego rodzaju stojące blisko siebie (do 30 m), poza walką: ludzie przechodzą do najliczniejszego, do 20 w oddziale.',
  merged: 'Oddziały połączone',
  characterLabel: 'Przeciwnik gra',
  characters: { balanced: 'z umiarem', builder: 'jak budowniczy', raider: 'jak najeźdźca' },
  tutorialTitle: 'Samouczek',
  tutorialSteps: [
    'Postaw drwala przy skraju lasu: zakładka Buduj → Drwal, kliknij przy drzewach.',
    'Postaw zagrodę (pola) i chatę (ludzie): zboże i nowi mieszkańcy.',
    'Postaw młyn i piekarnię: zboże → mąka → chleb, którym żyje miasto.',
    'Postaw kamieniołom przy szarej wychodni kamienia za zamkiem.',
    'Zwerbuj milicję: zakładka Werbunek → Milicja (szkoli się przy zamku).',
    'Zaznacz oddział lewym przyciskiem i kliknij prawym w teren, żeby go przesunąć.',
    'Postaw koszary: tam szkolą się piechurzy, łucznicy i jazda.',
  ],
  tutorialDone: 'Gotowe! Teraz potyczka z komputerem albo obrona przed falami.',
  defenceLeft: 'Obrona: do końca',
  wave: 'fal',
  nextWave: 'następna za',
  startSites: ['Róg', 'Zachód', 'Południe'],
  mapLabel: 'Mapa',
  goalLabel: 'Cel',
  weatherLabel: 'Pogoda',
  weathers: { changing: 'Zmienna', clear: 'Pogodnie', rain: 'Deszcz', fog: 'Mgła', gale: 'Wichura' },
  weatherAbout: {
    clear: 'Pogodnie: nic nie przeszkadza.',
    rain: 'Deszcz: łuki niosą bliżej (−15%) i mniej celnie, broń palna i działa ładują o połowę dłużej, poza drogami wszyscy idą wolniej (błoto), szarża jest słabsza o 40%, a pożary gasną szybciej.',
    fog: 'Mgła: strzela się tylko na 60% zasięgu (działa na 75%). Dobra chwila, żeby podejść pod strzelców.',
    gale: 'Wichura: strzały lecą dużo mniej celnie, z wiatrem o 15% dalej, pod wiatr o 15% bliżej. Wiatraki mielą o 35% szybciej, ale ogień łatwiej się przenosi.',
  },
  weatherOver: 'Przejaśnia się.',
  happeningsLabel: 'Wydarzenia',
  happeningsOnOff: { on: 'Tak', off: 'Nie' },
  happenings: {
    harvest: { name: 'Urodzaj', about: 'Urodzaj: przez 2 minuty zboże i winorośl rosną dwa razy szybciej, u wszystkich.' },
    fair: { name: 'Jarmark', about: 'Jarmark: przez 2 minuty targ kupuje o ćwierć drożej i sprzedaje o ćwierć taniej, u wszystkich.' },
    masters: { name: 'Wędrowni mistrzowie', about: 'Wędrowni mistrzowie: przez 2 minuty warsztaty pracują o 35% szybciej, u wszystkich.' },
    sickness: { name: 'Zaraza', about: 'Zaraza: przez półtorej minuty warsztaty pracują o ćwierć wolniej i nikt się nie wprowadza, u wszystkich.' },
    volunteers: { name: 'Ochotnicy', about: 'Ochotnicy: do każdego zamku przyszedł za darmo oddział pospolitego ruszenia (jeśli jest miejsce w wojsku).' },
    sparks: { name: 'Susza', about: 'Susza: w każdym mieście od iskry zajął się jeden dach. Studnia w zasięgu go ugasi.' },
  },
  caravan: {
    came: 'Przez środek kraju jedzie karawana kupców. Postaw przy niej oddział, a pojedzie do twojego zamku.',
    ours: 'Kupcy jadą pod naszą strażą do zamku.',
    theirs: 'Wróg wziął karawanę pod swoją straż!',
    lost: 'Wróg odbił nam karawanę!',
    retaken: 'Odbiliśmy karawanę!',
    home: 'Karawana dojechała',
    enemyHome: 'Karawana dojechała do wroga.',
    gone: 'Kupcy odjechali z niczyją strażą.',
    tip: 'Karawana kupców',
  },
  fire: {
    broke: 'Pożar w mieście!',
    out: 'Pożar ugaszony.',
    burns: 'Płonie',
    fight: { rain: 'deszcz go gasi', enemy: 'wróg stoi obok i nikt nie gasi', well: 'ludzie gaszą wodą ze studni', none: 'nie ma studni w zasięgu, nikt nie gasi' },
    strength: 'Stan budynku',
  },
  goals: { keep: 'Zamek', land: 'Zamek lub ziemie' },
  goalAbout: '„Zamek lub ziemie”: wygrywa też ten, kto łącznie przez 12 minut trzyma co najmniej 2 z 3 miejsc na środku mapy (kopalnię, kamieniołom, wioskę). Wszystkie 3 liczą się podwójnie.',
  reign: {
    title: 'Władza nad ziemiami',
    ours: 'Ty',
    theirs: 'Wróg',
    held: 'Miejsca w twoich rękach i u wroga. Dwa z trzech wystarczą, żeby zegar biegł; trzy przyspieszają go dwa razy.',
    begun: 'Władasz ziemiami: trzymaj co najmniej dwa miejsca.',
    begunFoe: 'Wróg włada ziemiami! Odbij mu jedno z miejsc.',
    ended: 'Straciłeś władzę nad ziemiami.',
    endedFoe: 'Wróg stracił władzę nad ziemiami.',
    near: 'Do twojej wygranej zostało:',
    nearFoe: 'Do wygranej wroga zostało:',
    won: 'Ziemie pośrodku są twoje. Wróg uznał twoją władzę.',
    lost: 'Wróg zbyt długo władał ziemiami pośrodku.',
  },
  townFell: 'Zamek jednego z panów padł: jego ludzie się rozeszli, miasto spalone.',
  layouts: { field: 'Otwarte pole', river: 'Przeprawa', forest: 'Bór', valley: 'Dolina', fortress: 'Twierdza', triangle: 'Trzech panów' },
  loading: 'Wczytywanie',
  victory: 'Zwycięstwo',
  defeat: 'Porażka',
  victoryText: 'Zamek przeciwnika padł.',
  defeatText: 'Twój zamek padł.',
  kills: 'Pokonani wrogowie',
  losses: 'Straty własne',
  time: 'Czas',
  army: 'Wojsko',
  level: 'poziom',
  build: 'Buduj',
  upgrade: 'Ulepsz',
  demolish: 'Rozbierz',
  ruin: 'ruina',
  ruinAbout: 'Spalony w walkach o osadę. Nic nie robi, dopóki go nie odbudujesz: za połowę ceny nowego, budowniczowie stawiają go od fundamentów z połową drewna i kamienia.',
  rebuild: 'Odbuduj (½ ceny)',
  rebuildTip: 'Odbuduj za połowę ceny nowego budynku.',
  ruinsRebuilt: 'ruiny odbudowane',
  turnSite: 'Obróć (R)',
  sell: 'Sprzedaj',
  buy: 'Kup',
  marketNote: 'Przy każdym towarze: sprzedaj 10 (−10, +złoto) albo kup 10 (+10, −złoto).',
  pause: 'Wstrzymaj',
  unpause: 'Wznów',
  recruit: 'Werbunek',
  production: 'Produkcja',
  prodStock: 'w zamku',
  prodMade: 'wytwarza /min',
  prodNet: 'bilans /min',
  holdUps: 'Zatory',
  allWorking: 'Wszystkie warsztaty pracują.',
  prodYards: 'na podwórzach',
  priority: 'priorytet',
  kindPriorityTip: 'Kto pierwszy dostaje surowiec, gdy kilka warsztatów chce tego samego: ▲ ten rodzaj pierwszy, ▼ ostatni. Kliknij, by zmienić.',
  priorityTip: 'Priorytet tragarzy dla tego towaru: ▲ wysoki (noszą go najpierw), · zwykły, ▼ niski. Kliknij, by zmienić.',
  orderHead: 'zamówione',
  orderTip: 'Zamówienie: warsztaty robią tyle i stają (∞ = bez limitu, 0 = wstrzymane). Warsztaty uzbrojenia startują z zerem: pracują dopiero po zamówieniu.',
  orderArms: 'Zamów uzbrojenie',
  ordered: 'Zamówione do zrobienia',
  pauseTip: 'Pauza (Spacja): bitwa staje, rozkazy można wydawać dalej',
  pausedBanner: '<b>Pauza</b> · wydawaj rozkazy (Shift + prawy: do kolejki) · Spacja wznawia',
  fromKeep: 'od zamku',
  fromBuilding: 'od budynku',
  orderLess: 'Mniej',
  orderMore: 'Więcej',
  orderInf: 'Kliknij: bez limitu (∞)',
  transport: 'Transport',
  transportTip: 'Ile tragarz niesie za jednym razem i jak szybko idzie. Wyższy poziom: wózki ręczne, potem wozy konne.',
  transportLevels: ['na plecach', 'wózki ręczne', 'wozy konne'],
  carries: 'ładunek',
  faster: 'szybciej',
  transportRaising: 'Ulepszanie transportu',
  transportRaised: 'Transport ulepszony',
  needsKeepLevel: 'wymaga zamku poziomu',
  buildingsTab: 'Budynki',
  buildGroups: { town: 'Osada', food: 'Żywność', goods: 'Surowce', arms: 'Broń i wojsko', defence: 'Obrona i drogi' },
  compactBar: 'Zasoby: same ikony albo ikony z nazwami',
  gunOrders: 'Działa: prawy przycisk na wrogi mur — ostrzał, aż runie wyłom; na budynek albo oddział — atak; na ziemię — przejazd. Strzelają z miejsca, nie w ruchu.',
  closeNote: 'Zamknij',
  lastErrors: 'Błędy z poprzedniego uruchomienia',
  lastErrorsAbout: 'Tak zakończyło się poprzednie uruchomienie. Skopiuj tekst i wklej go w wiadomości: to pomoże naprawić błąd.',
  copyText: 'Kopiuj',
  copied: 'Skopiowano',
  gfxLostReload: 'Urządzenie zabrało grze grafikę. Gra jest zapisana i zaraz wróci…',
  gfxLostLoading: 'Zabrakło pamięci na grafikę podczas wczytywania. Zamknij inne karty i aplikacje albo włącz lżejszą grafikę.',
  gfxLostStop: 'Urządzenie kilka razy z rzędu zabrało grze grafikę. Gra jest zapisana. Zamknij inne karty i aplikacje, potem wczytaj ją ponownie.',
  gfxLostGone: 'Urządzenie zabrało grze grafikę, a przeglądarka nie przyjęła zapisu tej chwili. Twój wcześniejszy zapis jest nienaruszony.',
  tryAgain: 'Wczytaj ponownie',
  tryVeryLow: 'Uruchom na grafice „Bardzo niska”',
  startFailed: 'Gra nie wystartowała:',
  gfxProblem: 'Grafika nie ruszyła na tym urządzeniu. Zrób zrzut tego okna i wyślij go: to pomoże naprawić błąd.',
  listTip: 'Kliknij: pokaż następny budynek tego rodzaju i otwórz jego panel.',
  underConstructionShort: 'w budowie',
  idleShort: 'stoi',
  count: 'liczba',
  levels: 'poziomy',
  inYards: 'na podwórzach',
  usesPerMin: 'zużywa /min (pełna praca)',
  noBuildings: 'Jeszcze nic nie zbudowano.',
  lacks: 'brak',
  show: 'pokaż',
  raid: 'Wróg w osadzie!',
  yardFullAlarm: 'Pełne podwórze, tragarze nie nadążają:',
  noTreesAlarm: 'Drwal nie ma dorosłych drzew w zasięgu:',
  queue: 'W szkoleniu',
  halt: 'Stój (H)',
  selectAll: 'Całe wojsko (Ctrl+A)',
  unselectAll: 'Odznacz (Esc)',
  unselectAllTip: 'Odznacz wszystkie oddziały (Esc). Jeden oddział: × na jego karcie albo Ctrl + klik na nim; Ctrl + ramka odznacza oddziały w ramce.',
  unselectOne: 'Odznacz ten oddział (albo Ctrl + klik na nim)',
  men: 'ludzi',
  morale: 'Morale',
  fatigue: 'Zmęczenie',
  underConstruction: 'Budowa',
  working: 'Pracuje',
  waiting: 'Czeka na surowiec',
  pausedBuilding: 'Wstrzymany',
  maxLevel: 'Najwyższy poziom',
  needsBarracksLevel: 'koszary poz.',
  needsFoundryLevel: 'ludwisarnia poz.',
  hintIdle: 'Wybierz budynek z listy i wskaż miejsce na mapie. Kliknij oddział, żeby wydać rozkaz.',
  hintArmyTouch: 'Stuknij w mapę: marsz (dwa stuknięcia: bieg). Przytrzymaj palec i przeciągnij: front i kierunek. Na wroga: atak. Stuknij zaznaczony oddział albo × na karcie: odznacz.',
  hintArmy: 'Prawy przycisk: marsz. Dwa kliknięcia albo B: bieg. Przytrzymaj prawy i przeciągnij: linia i kierunek. Na wroga: atak. Shift: do kolejki. Spacja: pauza. Ctrl+cyfra: grupa i jej szyk.',
  starving: 'Głód! Produkcja zwalnia, podatki ustają, morale spada.',
  fed: 'Miasto znów ma co jeść.',
  routed: 'Nasz oddział ucieka!',
  rallied: 'Oddział zebrał się i wraca do szyku.',
  shattered: 'Nasz oddział został rozbity.',
  enemyRouted: 'Wróg ucieka!',
  built: 'Budowa ukończona',
  recruited: 'Nowy oddział gotów',
  lost: 'Straciliśmy budynek',
  attackWarning: 'Wróg pod miastem!',
  state: { hold: 'stoi', move: 'maszeruje', attack: 'atakuje', siege: 'szturmuje', routing: 'ucieka', fighting: 'walczy' },
  helpTitle: 'Sterowanie',
  help: [
    'WASD / strzałki / krawędź ekranu: przesuwanie mapy',
    'Kółko myszy: zoom (do widoku całej mapy) · środkowy przycisk: przesuwanie mapy · prawy przycisk przeciągnięty albo Q / E: obrót',
    'Budowa: wybierz budynek, R obraca, lewy przycisk stawia, prawy anuluje · G: droga',
    'Lewy przycisk: zaznacz · przeciągnij: ramka · Shift: dodaj · Ctrl: odznacz (klik albo ramka)',
    'Prawy przycisk (klik): marsz / atak · dwa kliknięcia: bieg · B: marsz albo bieg · Ctrl + przeciągnięcie prawym: front',
    'H: stój · Ctrl+A: całe wojsko · Esc: odznacz / pauza · F3: pomiar',
    'Ctrl+1…9: zapamiętaj grupę · 1…9: zaznacz (dwa razy: kamera do niej) · dwuklik oddziału: wszystkie tego rodzaju na ekranie · Ctrl+F5…F8: zapamiętaj widok, F5…F8: wróć',
    'Dotyk: palec przesuwa, dwa palce przybliżają i obracają, stuknięcie zaznacza, stawia i rozkazuje · przytrzymaj i przeciągnij: front oddziałów · stuknij zaznaczony oddział: odznacz',
  ],
  groupKept: 'Zapamiętano grupę',
  formationKept: 'Zapamiętano szyk (oddziały idą razem w tym ustawieniu) pod klawiszem',
  ranksLabel: 'Szeregi',
  formationLabel: 'Szyk',
  formations: { line: 'Prostokąt', wedge: 'Klin', loose: 'Luźny' },
  stanceLabel: 'Postawa',
  stances: { normal: 'Zwykła', shields: 'Tarcze', pikeWall: 'Ściana pik' },
  fireLabel: 'Strzelanie',
  fireAtWill: 'Dowolne',
  fireOnOrder: 'Na rozkaz',
  formationTips: {
    wedge: 'Klin (jazda): szarża mocniejsza o 60 %, obrona słabsza.',
    loose: 'Szyk luźny: strzały trafiają o połowę rzadziej, wręcz słabiej.',
    shields: 'Za tarczami: dwa razy mniej trafień strzał, marsz wolniejszy, cios słabszy.',
    pikeWall: 'Ściana pik: oddział stoi; szarża z przodu nic nie daje, jazda obrywa podwójnie.',
    fire: 'Dowolne: strzelcy sami wybierają cel w zasięgu. Na rozkaz: tylko w to, na co ich poślesz.',
  },
  saveGame: 'Zapisz grę',
  foldPanel: 'Zwiń / rozwiń panel (więcej mapy)',
  confirmYes: 'Tak',
  confirmNo: 'Nie',
  confirmTurn: 'Obróć',
  turnOneStreet: 'Na siatce drzwi patrzą na ulicę: tu jest tylko jedna (wyłącz siatkę T albo wybierz inny kwadrat)',
  hintConfirmBuild: 'postawić tutaj? Tak / Nie · Obróć: drzwi w inną stronę · stuknij gdzie indziej: przesuń',
  benchmark: 'Test wydajności',
  copy: 'Kopiuj',
  loadGame: 'Wczytaj grę',
  saved: 'Zapisano',
  saveFailed: 'Przeglądarka nie przyjęła zapisu',
  volumeLabel: 'Głośność',
  ambienceLabel: 'Odgłosy okolicy',
  musicLabel: 'Muzyka',
  fpsLabel: 'Limit klatek na sekundę',
  fpsNone: 'Bez limitu',
  fullScreenLabel: 'Pełny ekran',
  quitGame: 'Wyjdź z gry',
  edgeScrollLabel: 'Krawędź ekranu',
  lightLabel: 'Pora dnia',
  lights: { passing: 'Zmienna', morning: 'Rano', noon: 'Południe', afternoon: 'Popołudnie', evening: 'Wieczór', night: 'Noc' },
  on: 'przesuwa',
  off: 'nie',
  viewKept: 'Zapamiętano widok',
  counters: {
    militia: 'Tania obrona domu. Słaba na każde regularne wojsko.',
    pikemen: 'Dobrzy na: jazdę. Słabi na: łuczników, kuszników, mieczników.',
    archers: 'Dobrzy na: piechotę bez tarcz z daleka. Słabi na: jazdę, kuszników.',
    swordsmen: 'Dobrzy na: pikinierów, łuczników wręcz. Słabi na: lancknechtów, kuszników.',
    landsknechts: 'Dobrzy na: jazdę, mieczników. Słabi na: łuczników i kuszników.',
    crossbowmen: 'Dobrzy na: opancerzonych (kolczuga). Słabi na: lekką jazdę.',
    lightCavalry: 'Dobra na: strzelców, machiny, uciekających. Słaba na: pikinierów, lancknechtów.',
    heavyCavalry: 'Dobra na: mieczników, strzelców. Słaba na: pikinierów, lancknechtów, kuszników.',
    cannon: 'Dobre na: oddziały z daleka, mury i budynki. Słabe na: każdego, kto podejdzie blisko.',
    mortar: 'Dobry na: mury, budynki, zbite szyki. Słaby na: wszystko z bliska.',
    falconets: 'Dobre na: piechotę w szyku, strzelców. Słabe na: mury, jazdę z bliska.',
    culverins: 'Dobre na: mury, inne działa, piechotę z daleka. Słabe na: jazdę, która dopadnie.',
    horseGuns: 'Dobre na: piechotę w szyku, strzelców, szybkie wsparcie. Słabe na: mury, jazdę z bliska.',
    fieldGuns: 'Dobre na: kolumny i linie piechoty, inne działa, mury. Słabe na: jazdę z bliska.',
    musketeers: 'Dobrzy na: ciężkozbrojnych z daleka (kula przebija zbroję). Słabi na: jazdę, wszystko wręcz.',
    cuirassiers: 'Dobrzy na: muszkieterów, piechotę w marszu. Słabi na: pikinierów, piechotę liniową z bagnetem.',
    dragoons: 'Dobrzy na: szybki ogień tam, gdzie trzeba. Słabi na: kirasjerów, huzarów.',
    lineInfantry: 'Dobra na: piechotę i jazdę z czoła (salwa i bagnet). Słaba na: działa, strzelców z daleka.',
    riflemen: 'Dobrzy na: wszystko z daleka, obsługi dział. Słabi na: jazdę, walkę wręcz.',
    hussars: 'Dobrzy na: strzelców, działa, uciekających. Słabi na: piechotę liniową w szyku.',
  },
  paceLabel: 'Tempo',
  paceWalk: 'Marsz',
  paceRun: 'Bieg',
  paceTip: 'Marsz albo bieg (B): od razu dla zaznaczonych w drodze i dla kolejnych rozkazów. Bieg jest szybszy, ale męczy (cienki pasek pod morale), a zmęczeni walczą słabiej. Dwa kliknięcia zawsze wysyłają biegiem; do ataku podchodzi się biegiem.',
  paceWalkNow: 'Rozkazy: marszem',
  paceRunNow: 'Rozkazy: biegiem',
  runningState: 'biegnie',
  updateReady: 'Pobrano nową wersję gry — włączy się przy następnym uruchomieniu.',
  offlineReady: 'Offline: gotowe — gra działa bez internetu',
  offlineLoading: 'Offline: pobieranie gry na urządzenie {p}% — zostaw ją otwartą z internetem',
  offlineUnpacking: 'Zapisywanie gry na dysku: {p}%',
  offlineUpdating: 'Offline: gotowe · pobieranie nowej wersji {p}%',
  offlineFailed: 'Offline: pobieranie przerwane — dokończy się, gdy wróci internet',
  updateNow: 'Uruchom teraz',
  menu: 'Menu',
  speed: 'Tempo',
  makes: 'daje',
  from: 'z',
  taxes: 'podatek',
  rations: 'racji/min',
  trains: 'Szkoli',
  road: 'Droga (G)',
  roadAbout: 'Ludzie chodzą drogą szybciej i sami ją wybierają. Kliknij dwa budynki: trasa wytyczy się sama. Kosztuje kamień.',
  people: 'Ludzie',
  free: 'wolni',
  residents: 'mieszkańców',
  stores: 'Skład',
  yard: 'Podwórze',
  fields: 'Pola',
  hintBuild: 'Lewy przycisk: postaw · R: obróć · T: siatka · prawy przycisk / Esc: anuluj · Shift: stawiaj kolejne',
  hintBuildTouch: 'Stuknij w mapę tam, gdzie ma stanąć, potem potwierdź · ten sam budynek w menu: anuluj',
  grid: 'Siatka',
  gridTip: 'Miasto w szachownicę: budynki co 16 m w kwartałach 2×2, między kwartałami ulice (4 m). Drzwi patrzą na ulicę (R wybiera drugą ulicę narożnika). Droga sama łapie drzwi i ulice i biegnie między działkami. Wyłączona: budynki i drogi dowolnie, droga prosto.',
  gridOn: 'wł.',
  gridOff: 'wył.',
  hintRoadStart: 'Droga: wskaż początek odcinka. Prawy przycisk / Esc / „Droga” jeszcze raz: koniec budowy dróg.',
  hintRoadEnd: 'Droga: wskaż koniec odcinka (z Shift kolejny odcinek zacznie się tutaj). Prawy przycisk / Esc / „Droga” jeszcze raz: anuluj początek.',
  roadCost: 'kamienia',
  hintWayStart: 'Droga: wskaż początek: budynek, ulicę albo wolne miejsce. Sama znajdzie drzwi. Siatka wył. (T): prosta linia.',
  hintWayEnd: 'Droga: wskaż koniec. Trasa wytyczy się sama (Shift: dalej z tego miejsca).',
  hintWayNearest: 'Droga: kliknij ten budynek jeszcze raz, a połączy się z najbliższą ulicą.',
  wayThere: 'Tu już jest droga.',
  street: 'ulica',
  streetLater: 'brak kamienia: ulica sama, gdy przyjdzie kamień',
  turnLeft: 'Obróć mapę w lewo (Q)',
  turnRight: 'Obróć mapę w prawo (E)',
  work: { working: 'Pracuje', building: 'Budowa', paused: 'Wstrzymany', noWorker: 'Brak pracownika', noInput: 'Czeka na surowiec', yardFull: 'Podwórze pełne — czeka na tragarzy', noTrees: 'Brak dorosłych drzew w zasięgu — czeka, aż sadzonki urosną', orderDone: 'Zamówienie wykonane — czeka na następne', waiting: 'Czeka' },
  recruits: 'rekrutów w drodze',
  rearm: 'Przezbrój',
  rearmed: 'Oddział przezbrojony',
  rearmingState: 'przezbraja się',
  builtCount: 'stoi',
  marketLevelNote: 'Każdy poziom targu zbliża cenę kupna i sprzedaży.',
  gain: {
    next: 'Następny poziom',
    pace: 'tempo pracy ×{a} → ×{b}',
    residents: 'mieszkańców {a} → {b}',
    strips: 'pasów pola {a} → {b}',
    units: 'nowe jednostki: {a}',
    market: 'sprzedaż {a} → {b}, kupno {c} → {d} wartości',
    morale: 'morale oddziałów +{a} → +{b}',
    reach: 'zasięg do chat {a} → {b} m',
    tower: 'strzelców {a} → {b}, zasięg z góry +{c} → +{d} m',
    storehouse: 'ładowanie {a} → {b} s, tragarze wybierają go jak bliższy o {c} m',
    gold: 'złota z miasta +{a} → +{b} %',
    workshops: 'warsztaty szybciej o {a} → {b} %',
    hp: 'wytrzymałość {a} → {b}',
  },
  risingCount: 'w budowie',
  limberingState: 'zaprzęga',
  unlimberingState: 'odprzęga',
  reinforce: 'Uzupełnij',
  reinforceTip: 'Uzupełnia oddział do pełnego składu: złoto i broń za każdego nowego, ludzie przychodzą z miasta. Nowi rozwadniają doświadczenie; poległego kapitana zastępuje jeden z nich.',
  reinforced: 'Oddział uzupełniony',
  reinforcingState: 'czeka na uzupełnienie',
  ranks3: ['zieloni', 'zaprawieni', 'weterani'],
  rankTip: 'Doświadczenie rośnie z każdym zabitym wrogiem: zaprawieni i weterani lepiej walczą, celniej strzelają i trudniej ich złamać.',
  captain: 'kapitan',
  noCaptain: 'bez kapitana',
  captainFell: 'Poległ kapitan oddziału',
  promoted: 'Oddział zyskał doświadczenie',
  unpaid: 'Brak złota na żołd: wojsko traci ducha',
  paid: 'Żołd znów wypłacany',
  payTip: 'żołd',
  atKeep: 'w zamku, bez koszar',
  wall: 'Mur',
  wallAbout: 'Kamienny mur rysowany od punktu do punktu. Zatrzymuje wszystkich; wróg go rozbija, machiny szybciej. Twoi przechodzą przez bramy.',
  hintWallStart: 'Mur: wskaż początek odcinka. Prawy przycisk / Esc / „Mur” jeszcze raz: koniec budowy murów.',
  hintWallEnd: 'Mur: wskaż koniec odcinka (z Shift kolejny odcinek zacznie się tutaj). Prawy przycisk / Esc / „Mur” jeszcze raz: anuluj początek.',
  gate: 'Brama',
  gateAbout: 'Brama (10 m): twoi ludzie i żołnierze przez nią przechodzą, dla wroga to mur — mocniejszy niż zwykły. Kliknij we własny mur albo postaw ją samą na wolnym terenie (R obraca) i doprowadź do niej mur później.',
  hintGate: 'Brama: kliknij we własny mur albo w wolny teren. Prawy przycisk / Esc: koniec.',
  hintGateAlone: 'Brama stanie sama (+ kamień na jej mur); R obraca. Mur doprowadzisz do niej później.',
  garrison: 'Załoga',
  ungarrison: 'Wyprowadź załogę',
  garrisoned: 'Strzelcy weszli do wieży',
  wallBroken: 'Mur przebity!',
  points: { mine: 'Bogata kopalnia', quarry: 'Kamieniołom w polu', village: 'Wieś' },
  pointAbout: 'postaw przy niej oddział na 20 s bez wroga w pobliżu, a da dochód',
  pointTaken: 'Zajęliśmy:',
  pointLost: 'Wróg zajął:',
  nobodys: 'niczyja',
  taking: 'zajmuje',
  siege: {
    label: 'Na mury',
    ladders: 'Drabiny',
    laddersTip: 'Oddział staje i robi drabiny. Potem prawy klik na mur wroga: stawia je i przechodzi górą. Po tych samych drabinach przejdzie każda twoja piechota.',
    ram: 'Taran',
    ramTip: 'Oddział staje i robi taran pod daszkiem. Potem prawy klik na bramę albo mur wroga: wyważa je. Idzie wolno, daszek zatrzymuje część strzał.',
    drop: 'Porzuć',
    dropTip: 'Zostawia drabiny albo taran i idzie dalej zwykłym krokiem.',
    making: 'robi',
    withLadders: 'niesie drabiny',
    withRam: 'pcha taran',
    raising: 'stawia drabiny',
    ramming: 'bije taranem',
    onWall: 'na murze',
    ready: 'Gotowe: wskaż mur wroga prawym klikiem',
    laddersUp: 'Drabiny stoją, wojsko idzie na mur',
    enemyLadders: 'Wróg stawia drabiny!',
    laddersDown: 'Drabiny zrzucone',
    goingUp: 'Wchodzą na mur',
    noPost: 'Na tym murze nie ma już wolnego miejsca',
    ownWall: 'Mur (twój). Prawy klik z zaznaczoną piechotą: wchodzi na mur; strzelcy strzelają stamtąd dalej i są osłonięci',
    enemyWall: 'Mur (wroga). Prawy klik: działa go burzą, piechota szturmuje drabinami albo taranem',
    gate: 'Brama',
  },
  hover: { stone: 'Wychodnia kamienia — postaw obok kamieniołom', ore: 'Ruda żelaza — postaw obok kopalnię', forest: 'Las — drwal przy jego skraju', lake: 'Jezioro — rybak na brzegu', mountain: 'Góry — nie do przejścia', crag: 'Skały — trzeba je obejść', enemy: 'wroga', yours: 'twój' },
};

const en: Strings = {
  title: 'Marchland',
  subtitle: 'Medieval strategy: a town, formations, a battle',
  resources: { gold: 'Gold', wood: 'Wood', planks: 'Planks', stone: 'Stone', grain: 'Grain', flour: 'Flour', grapes: 'Grapes', wine: 'Wine', ale: 'Ale', bread: 'Bread', fish: 'Fish', meat: 'Meat', sausage: 'Sausages', hide: 'Hides', leatherArmor: 'Leather', ironOre: 'Ore', iron: 'Iron', weapon: 'Weapons', mailArmor: 'Mail', bow: 'Bows', horse: 'Horses', musket: 'Muskets', powder: 'Powder' },
  buildings: {
    house: { name: 'House', about: 'People live here: workers, carriers, builders and recruits. Fed, they pay tax.' },
    gunsmith: { name: 'Gunsmith', about: 'Second age (keep 4): bores barrels and fits stocks: a musket from iron and timber.' },
    powderMill: { name: 'Powder Mill', about: 'Second age (keep 4): grinds charcoal and saltpetre into powder (from timber and stone).' },
    cathedral: { name: 'Cathedral', about: 'The great building of the middle ages (keep 3, one to a town): every regiment fights with more heart (+8 morale) and houses fill sooner.' },
    townHall: { name: 'Town Hall', about: 'The great building of the early modern age (keep 4, one to a town): the town brings in 25% more gold.' },
    manufactory: { name: 'Manufactory', about: 'The great building of the 19th century (keep 5, one to a town): every workshop works 20% faster.' },
    foundry: { name: 'Gun Foundry', about: 'Casts guns from iron: cannon (level 1) and mortars (level 2). Their crews come from the town like recruits.' },
    tavern: { name: 'Tavern', about: 'The innkeeper sells the ale from the brewery: gold besides the tax (1 ale → 2 gold).' },
    chapel: { name: 'Chapel', about: 'While it stands every regiment of the side fights with more heart (+6 morale).' },
    well: { name: 'Well', about: 'Puts out fires within 40 m, and houses in that reach take in newcomers a quarter sooner.' },
    brewery: { name: 'Brewery', about: 'Brews ale from grain (2 grain → 2 ale) for the tavern.' },
    market: { name: 'Market', about: 'Sells surplus for gold and buys what is short — at a poor rate: sold for 60% of worth, bought for 160%. A way out of a stalled chain, not a way to get rich.' },
    storehouse: { name: 'Storehouse', about: "A second store of the town's goods: carriers bring to and fetch from the nearest store. Build it by a far village." },
    sawmill: { name: 'Sawmill', about: 'Saws logs into planks. Higher levels of buildings take planks for half their timber.' },
    forester: { name: 'Forester', about: 'Tends the young wood round his lodge: plants by bare stumps and looks after saplings so they grow faster. Must stand by the forest.' },
    hunter: { name: 'Hunter', about: 'Hunts in the woods: meat and hides before you can afford pigs. Must stand by the forest.' },
    woodcutter: { name: 'Woodcutter', about: 'Wood for building, for the smithy and the fletcher. Must stand by the forest.' },
    quarry: { name: 'Quarry', about: 'Stone for masonry buildings and roads. Must stand by a stone outcrop.' },
    farm: { name: 'Farm', about: 'The farmer breaks, sows and reaps strips of land behind the farm. Grain: for bread, pigs and horses. Needs open land behind it.' },
    fisher: { name: 'Fisher', about: 'Catches fish in the lake. A fish is one ration. Must stand by the water.' },
    windmill: { name: 'Windmill', about: 'Grinds grain into flour for the bakery. Its sails turn while it works.' },
    bakery: { name: 'Bakery', about: 'Bakes bread from flour. A loaf is one ration.' },
    vineyard: { name: 'Vineyard', about: 'The vintner plants rows of vines behind the house: once planted they bear grapes every season. Takes up land like a farm\'s fields.' },
    winery: { name: 'Winery', about: 'Presses grapes into wine. A house with wine pays more tax and fills faster.' },
    pigFarm: { name: 'Pig farm', about: 'Pigs eat grain and give meat and hides.' },
    butcher: { name: 'Butcher', about: 'Makes sausages from meat. A sausage is two rations.' },
    tannery: { name: 'Tannery', about: 'Turns hides into armour for pikemen, shooters and light cavalry.' },
    ironMine: { name: 'Iron mine', about: 'Ore for the smelter. Must stand by an ore outcrop.' },
    smelter: { name: 'Smelter', about: 'Smelts iron from ore in a bloomery, burning wood.' },
    smithy: { name: 'Smithy', about: 'Forges weapons from iron, burning wood.' },
    armourer: { name: 'Armourer', about: 'Mail for swordsmen, landsknechts and knights.' },
    fletcher: { name: 'Fletcher', about: 'Bows and crossbows from wood.' },
    stable: { name: 'Stable', about: 'Breeds horses on grain.' },
    tower: { name: 'Watchtower', about: 'A stone tower for up to 4 archers or crossbowmen, who shoot further from its top. Select shooters and right-click the tower. It can stand anywhere, by a far mine for one.' },
    barracks: { name: 'Barracks', about: 'Townspeople called up take their equipment here and form up. A higher level trains better regiments.' },
  },
  units: {
    militia: { name: 'Militia', about: 'Townsmen with a spear and a wooden shield, no armour. Raised at the keep before there is a barracks. Defends the town and its land only; re-armed at the barracks it becomes an army that can attack.' },
    pikemen: { name: 'Pikemen', about: 'Leather armour, a pike and a small shield. Standing in formation they stop a cavalry charge; little keeps arrows off them.' },
    archers: { name: 'Archers', about: 'Shoot to 80 m. Die in melee.' },
    swordsmen: { name: 'Swordsmen', about: 'Heavy foot: full armour, sword and shield. They win a straight fight on foot and stand under shot.' },
    landsknechts: { name: 'Landsknechts', about: 'Heavy pikemen: a five-metre pike in both hands, half-armour and a large shield on the forearm. They outreach any foot, stop horses and stand under arrows; they can form a shield wall.' },
    crossbowmen: { name: 'Crossbowmen', about: 'Slow to span, flat-shooting to 70 m; a bolt goes through mail.' },
    lightCavalry: { name: 'Light cavalry', about: 'Leather armour, spear, sword and shield on a fast horse. For archers, engines and pursuit; not for pikes.' },
    heavyCavalry: { name: 'Knights', about: 'Heavy knights: a lance for the charge that breaks a line, then sword and shield.' },
    cannon: { name: 'Cannon', about: 'Two guns from the foundry. A ball to 120 m goes through any armour and holes walls; helpless up close.' },
    musketeers: { name: 'Musketeers', about: 'Second age (barracks 4): leather coat and musket. A ball goes through any armour to 75 m, but loading takes 18 s and the shot goes wide. A stand-in model until their own.' },
    cuirassiers: { name: 'Cuirassiers', about: 'Second age (barracks 4): heavy horse in breastplate and helmet, with broadsword and pistols; the charge still breaks a line.' },
    dragoons: { name: 'Dragoons', about: 'Second age (barracks 4): musketeers on horseback: they ride up fast and fire from the saddle to 60 m.' },
    lineInfantry: { name: 'Line infantry', about: 'Third age (barracks 5): uniform and no armour, a flintlock with a bayonet; loads in 14 s, shoots to 90 m, the bayonet holds horse off.' },
    riflemen: { name: 'Riflemen', about: 'Third age (barracks 5): a rifled gun, true to 130 m, slow to load. For officers and gun crews.' },
    hussars: { name: 'Hussars', about: 'Third age (barracks 5): the fastest horse, sabre in hand; raids and pursuit.' },
    mortar: { name: 'Mortar', about: 'A heavy ball on a high arc to 150 m: scatters a formation, brings down walls, towers and the keep. Cannot shoot closer than 40 m.' },
    falconets: { name: 'Falconets', about: 'The second age\'s light guns (foundry level 4): cheap, quick on the march, a ball to 110 m, loaded in 7 s.' },
    culverins: { name: 'Culverins', about: 'The second age\'s heavy guns (foundry level 4): dear and slow, but they reach 170 m and break walls.' },
    horseGuns: { name: 'Horse guns', about: 'The third age\'s light guns (foundry level 5): they gallop with the cavalry, cheap, a ball to 140 m, loaded in 6 s.' },
    fieldGuns: { name: 'Field guns', about: 'The third age\'s heavy battery (foundry level 5): the farthest shot (210 m), the ball rolls on through a column; dear and slow.' },
  },
  results: {
    cannotAfford: 'Not enough resources.',
    tooFar: 'Too far: build within the keep\'s reach or up to 70 m from a building of yours.',
    offMap: 'Off the map: no building beyond the darker edge of the land.',
    apart: 'Too far apart: regiments to merge must stand within 30 m of each other.',
    needsWoods: 'A forester or a hunter must stand by the woods: within 40 m of their edge.',
    blocked: 'The place is taken or under water.',
    tooSteep: 'The ground is too steep.',
    needsForest: 'A woodcutter must stand by the forest, with at least 20 grown trees in reach.',
    needsWater: 'A fisher must stand by the lake.',
    needsStone: 'A quarry must stand by a stone outcrop.',
    needsOre: 'A mine must stand by an ore outcrop.',
    needsLand: 'No open land behind the farm for its fields.',
    townFull: 'The town has all the buildings it may.',
    noPeople: 'No free people: build houses or wait for newcomers.',
    plotEmpty: 'Nothing stands here.',
    alreadyBuilt: 'Only a building still going up can be turned.',
    maxLevel: 'Already at the highest level.',
    underConstruction: 'Still under construction.',
    needsBarracks: 'Needs a barracks of a higher level.',
    needsFoundry: 'Needs a gun foundry (mortar: level 2).',
    needsMarket: 'Needs a market.',
    armyFull: 'The army is full: 100 men.',
    queueFull: 'The recruiting queue is full.',
    noSuchRegiment: 'No such regiment.',
    routing: 'That regiment is running and takes no orders.',
    cannotRearm: 'That regiment cannot be re-armed so.',
    notAtBarracks: 'The regiment must stand by its own barracks (militia: by the keep).',
    inCombat: 'The regiment is fighting: wait until the fight dies down.',
    fullStrength: 'The regiment is at full strength.',
    reinforcing: 'New men are already on their way.',
    rearming: 'The regiment is being re-armed.',
    cannotGarrison: 'Only shooters man a tower: archers, crossbowmen, musketeers, riflemen (one kind at a time; newcomers relieve the others).',
    towerFull: 'The tower is fully manned.',
    notThisUnit: 'This regiment cannot do that.',
    needsKeep: 'Raise the keep first: the barracks, the new ages\' buildings and their higher levels need the keep at their level.',
    onlyOne: 'The town already has this great building: one to a town.',
    needsWall: 'No gate here: point at your own wall (a straight stretch) or open ground clear of buildings and water.',
    defenceOnly: 'Militia only defends the town and its land. Re-arm it at the barracks to take it further.',
    gameOver: 'The game is over.',
  },
  difficulty: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  keep: 'Keep',
  eras: ['Middle Ages', 'Early modern age', '19th century'],
  newAge: 'a new age',
  keepAbout: 'The heart of the town: its store, archers on its walls. A higher level: a wider reach to build in, stronger walls, quicker arrows and taller barracks.',
  keepUpgrade: 'Raise the keep',
  keepRaising: 'Raising',
  keepHp: 'strength',
  keepReach: 'building reach',
  barracksUpTo: 'barracks up to level',
  keepRaised: 'The keep is raised!',
  generalHere: 'The general rides with this regiment: +6 morale to regiments within 45 m.',
  makeGeneral: 'General here',
  makeGeneralTip: 'The army\'s general rides with this regiment: regiments within 45 m of him fight with more heart. Should it break or fall, the whole army loses heart.',
  generalFell: 'The general has fallen! The whole army loses heart.',
  enemyGeneralFell: 'The enemy\'s general has fallen!',
  greatBuiltMine: 'A great building raised: {b}!',
  greatBuiltOther: 'The enemy raises a great building: {b}',
  ageEnteredMine: 'A new age: {a}!',
  ageEnteredOther: 'The enemy enters a new age: {a}',
  play: 'Play',
  version: 'Build',
  resume: 'Back to the game',
  restart: 'New game',
  paused: 'Paused',
  quality: 'Graphics',
  qualities: { ultra: 'Ultra (strong PC)', high: 'High', low: 'Low', minimal: 'Minimal' },
  difficultyLabel: 'Opponent',
  ageLabel: 'Starting age',
  startLabel: 'Keep',
  modeLabel: 'Mode',
  modes: { skirmish: 'Skirmish', battle: 'Quick battle', defence: 'Defence', tutorial: 'Tutorial', campaign: 'Campaign' },
  battle: {
    about: 'No town and no building: two armies, setting out and the fight. A few minutes long.',
    size: 'Size',
    sizes: { small: 'Small', medium: 'Medium', large: 'Large', huge: 'Huge' },
    age: 'Age',
    army: 'Your army',
    styles: { balanced: 'Mixed', foot: 'Foot', shot: 'Shooters', horse: 'Horse' },
    foe: 'Enemy army',
    foeAny: 'Any',
    goldLeft: 'gold left',
    regiments: 'regiments',
    clear: 'Clear',
    empty: 'Add at least one regiment.',
    more: 'Add',
    fewer: 'Take away',
    deployTitle: 'Set out your army',
    deployHint: 'Select regiments and point at a place on your side of the field: they stand there at once. An attack order waits for the signal.',
    hint: 'Click a regiment to give orders. Space stops the fight; orders may still be given.',
    begin: 'To battle!',
    beginTip: 'Begins the battle. The clock starts, and so does the enemy.',
    ours: 'Yours',
    theirs: 'Enemy',
    won: 'The field is yours: no enemy regiment stands in formation any more.',
    lost: 'The enemy held the field: your army is broken.',
    again: 'Again',
    toMenu: 'Menu',
  },
  missions: [
    {
      title: 'Tribute',
      briefing:
        'The invader has camped across the river: two hundred men, knights, swordsmen, landsknechts and crossbowmen. He demands a tribute: 600 gold, 200 bread and 40 weapons within 30 minutes. Pay, and he goes. If you do not, he falls on the town. A wall with watchtowers manned by crossbowmen, with crossbows, mortars and a gun behind the foot, holds it, hardly and at a price; in the open field you need an army as large as his. You win when all his regiments have been fleeing for 3 minutes. Weapons must be ordered on the Production tab: the smithy waits for an order. Pay with the button on the bar at the top. Second star: four regiments or more when you pay.',
    },
    {
      title: 'The camp across the river',
      briefing:
        'The invader took the tribute and stayed, but sent his men off to plunder. Three regiments hold the camp, two bands of foragers raid the villages on either side, and every five minutes one of them comes back. Cross at a ford and break them before they gather. Won when no enemy regiment is left. Second star: losses under 30 %.',
    },
    {
      title: 'The settlement retaken',
      briefing:
        'In the war the enemy took your settlement, the village in the middle of the valley. Four full regiments hold it (swordsmen, pikemen, landsknechts, crossbowmen), and a watchtower with four crossbowmen stands before it. Raise an army and take it back: it is yours when a regiment of yours stands 20 s on its market with no enemy within 30 m. In the 12th minute his relief comes from the edge of the map: heavy horse, swordsmen and crossbowmen. If it finds the settlement still his, after 3 minutes they all march on your town. Second star: the settlement taken before the relief comes.',
    },
    {
      title: 'Rebuilding and a great army',
      briefing:
        'The settlement is yours again and its market pays gold and grain. Build up the town and raise a great army: at least 160 men in 10 regiments (the barracks fill a regiment to 20, two of a kind can merge) and the keep at level 3. The enemy does not let go: in the 8th, 16th and 24th minute raids come, each stronger, and go for the keep. Second star: he razes not a single building.',
    },
    {
      title: 'The fortress',
      briefing:
        'Time to end this war under the walls of his castle. The fortress stands on a plateau: two rings of walls twice as hard as yours, 12 towers manned by crossbowmen, the outer gate on your side, the inner on a flank. A garrison stands between the walls, a sally party by the gate, and before the donjon the lord\'s guard: two regiments of heavy horse. You have the army of the last mission, two guns and two mortars, and barracks and a gun foundry in your camp. Mortars breach walls, guns break gates. When your guns come near the gate a sally comes out, and in the 15th minute his relief comes at your back. Won when the guard in the yard is broken. Lost when the camp falls or you have had no regiment for a minute. Second star: a breach within 10 minutes and no gun lost.',
    },
    {
      title: 'The bastion',
      briefing:
        'Years later, in a new age: his son has rebuilt the fortress on the plateau in the new way — walls banked with earth against guns, three times as hard as yours, musketeers on the towers, musketeers and pikes in both yards, cuirassiers and dragoons at the gate ready to sally at your guns, his guard of cuirassiers in the inner yard. Your town is of the second age: a gunsmith, a powder mill, a market, barracks and a gun foundry at level 4, muskets and powder in store, and two culverins and two falconets by the town. Make a breach, come through both rings and break the guard in the inner yard. After 15 minutes his relief comes from behind. Second star: a breach within 10 minutes and no gun lost.',
    },
  ],
  campaignTitle: 'Campaign',
  missionLabel: 'Mission',
  missionLocked: 'win the one before first',
  missionSoon: 'coming soon',
  missionStart: 'To battle',
  tributeTitle: 'Tribute',
  tributeLeft: 'left',
  tributePay: 'Pay the tribute',
  tributeTip: 'Pay the tribute once it all lies in the keep.',
  hostComing: 'The invader is coming! His host cannot be stopped in the field: defend the keep.',
  campLeft: 'enemy regiments',
  foragersBack: 'next foragers back in',
  settlementHis: 'the settlement is his',
  settlementTaking: 'taking the settlement',
  reliefIn: 'relief in',
  reliefHere: 'His relief is coming from the edge of the map!',
  reliefStrikes: 'he marches on the town',
  armyGoal: 'army',
  keepGoal: 'keep',
  raidIn: 'raid in',
  raidsOver: 'raids beaten off',
  raidComing: 'An enemy raid is coming for the town!',
  guardLeft: 'guard',
  breachMade: 'breach',
  noBreach: 'walls whole',
  sallyOut: 'A sally from the gate! They are going for your guns.',
  buildingsLost: 'buildings razed',
  missionWon: 'Mission won',
  missionLost: 'Mission lost',
  missionNext: 'Next mission',
  missionRetry: 'Try again',
  missionList: 'Missions',
  starsLabel: 'Stars',
  carriedNote: 'Up to the 8 strongest regiments and half the gold (at most 800) go on to the next mission.',
  mergeLabel: 'Merge',
  mergeTip: 'Merges the selected regiments of this kind standing close together (within 30 m), out of the fight: the men join the largest, up to 20 a regiment.',
  merged: 'Regiments merged',
  characterLabel: 'The enemy plays',
  characters: { balanced: 'steadily', builder: 'as a builder', raider: 'as a raider' },
  tutorialTitle: 'Tutorial',
  tutorialSteps: [
    'Put a woodcutter by the edge of the forest: Build tab → Woodcutter, click by the trees.',
    'Put down a farm (fields) and a house (people): grain and newcomers.',
    'Put down a mill and a bakery: grain → flour → the bread the town lives on.',
    'Put a quarry by the grey stone outcrop behind the keep.',
    'Recruit militia: Recruit tab → Militia (it trains by the keep).',
    'Select the regiment with the left button and right-click the ground to move it.',
    'Put down barracks: foot, archers and horse are trained there.',
  ],
  tutorialDone: 'Done! Now a skirmish against the computer, or the defence against waves.',
  defenceLeft: 'Defence: to go',
  wave: 'waves',
  nextWave: 'next in',
  startSites: ['Corner', 'West', 'South'],
  mapLabel: 'Map',
  goalLabel: 'Goal',
  weatherLabel: 'Weather',
  weathers: { changing: 'Changing', clear: 'Clear', rain: 'Rain', fog: 'Fog', gale: 'Gale' },
  weatherAbout: {
    clear: 'Clear: nothing in the way.',
    rain: 'Rain: bows carry less (−15%) and shoot wider, firearms and guns take half as long again to load, everyone is slower off the roads (mud), a charge is 40% weaker, and fires die sooner.',
    fog: 'Fog: shots carry only 60% as far (guns 75%). A good time to close with shooters.',
    gale: 'Gale: arrows fly much wider, 15% farther downwind and 15% shorter upwind. Windmills grind 35% faster, but fire spreads more easily.',
  },
  weatherOver: 'The sky is clearing.',
  happeningsLabel: 'Events',
  happeningsOnOff: { on: 'Yes', off: 'No' },
  happenings: {
    harvest: { name: 'Good harvest', about: 'Good harvest: for 2 minutes corn and vines grow twice as fast, for everyone.' },
    fair: { name: 'Fair', about: 'Fair: for 2 minutes the market pays a quarter more and charges a quarter less, for everyone.' },
    masters: { name: 'Wandering masters', about: 'Wandering masters: for 2 minutes workshops work 35% faster, for everyone.' },
    sickness: { name: 'Sickness', about: 'Sickness: for a minute and a half workshops work a quarter slower and nobody moves in, for everyone.' },
    volunteers: { name: 'Volunteers', about: 'Volunteers: a regiment of militia has come to every keep for nothing (if the army has room).' },
    sparks: { name: 'Drought', about: 'Drought: in every town a spark has set one roof alight. A well in reach will put it out.' },
  },
  caravan: {
    came: 'A merchants\' caravan is crossing the middle of the land. Stand a regiment by it and it will turn for your keep.',
    ours: 'The merchants are on their way to our keep under our guard.',
    theirs: 'The enemy has taken the caravan under his guard!',
    lost: 'The enemy has taken the caravan from us!',
    retaken: 'We have won the caravan back!',
    home: 'The caravan is in',
    enemyHome: 'The caravan has reached the enemy.',
    gone: 'The merchants have left, under nobody\'s guard.',
    tip: 'Merchants\' caravan',
  },
  fire: {
    broke: 'Fire in the town!',
    out: 'The fire is out.',
    burns: 'On fire',
    fight: { rain: 'the rain is putting it out', enemy: 'the enemy stands beside it and nobody fights it', well: 'people are fighting it with water from the well', none: 'no well in reach, nobody can fight it' },
    strength: 'Condition',
  },
  goals: { keep: 'The keep', land: 'Keep or land' },
  goalAbout: '“Keep or land”: whoever holds at least 2 of the 3 places in the middle (mine, quarry, village) for 12 minutes in all wins too. All 3 count double.',
  reign: {
    title: 'Hold on the land',
    ours: 'You',
    theirs: 'Enemy',
    held: 'Places in your hands and the enemy’s. Two of three keep the clock running; all three run it twice as fast.',
    begun: 'The land is yours: keep at least two places.',
    begunFoe: 'The enemy holds the land! Take one of the places back.',
    ended: 'You have lost hold of the land.',
    endedFoe: 'The enemy has lost hold of the land.',
    near: 'Until you win:',
    nearFoe: 'Until the enemy wins:',
    won: 'The land in the middle is yours. The enemy has bowed to it.',
    lost: 'The enemy held the land in the middle too long.',
  },
  townFell: 'One lord\'s keep has fallen: his men have scattered, his town is burnt.',
  layouts: { field: 'Open field', river: 'Crossing', forest: 'Forest road', valley: 'The valley', fortress: 'The fortress', triangle: 'Three lords' },
  loading: 'Loading',
  victory: 'Victory',
  defeat: 'Defeat',
  victoryText: 'The enemy keep has fallen.',
  defeatText: 'Your keep has fallen.',
  kills: 'Enemies brought down',
  losses: 'Own losses',
  time: 'Time',
  army: 'Army',
  level: 'level',
  build: 'Build',
  upgrade: 'Upgrade',
  demolish: 'Demolish',
  ruin: 'ruin',
  ruinAbout: 'Burnt in the fighting for the settlement. It does nothing until rebuilt: for half the price of a new one, builders raise it from its footings with half the timber and stone.',
  rebuild: 'Rebuild (½ price)',
  rebuildTip: 'Rebuild for half the price of a new building.',
  ruinsRebuilt: 'ruins rebuilt',
  turnSite: 'Turn (R)',
  sell: 'Sell',
  buy: 'Buy',
  marketNote: 'For each good: sell ten (−10, +gold) or buy ten (+10, −gold).',
  pause: 'Pause',
  unpause: 'Resume',
  recruit: 'Recruit',
  production: 'Production',
  prodStock: 'in the keep',
  prodMade: 'made /min',
  prodNet: 'change /min',
  holdUps: 'Hold-ups',
  allWorking: 'Every workshop is working.',
  prodYards: 'in yards',
  priority: 'priority',
  kindPriorityTip: 'Who gets an input first when several workshops want the same: ▲ this kind first, ▼ last. Click to change.',
  priorityTip: 'Carriers\' priority for this good: ▲ high (carried first), · normal, ▼ low. Click to change.',
  orderHead: 'ordered',
  orderTip: 'Order: the workshops make this much and stop (∞ = no limit, 0 = stopped).',
  orderArms: 'Order arms',
  ordered: 'On order',
  pauseTip: 'Pause (Space): the battle stops, orders can still be given',
  pausedBanner: '<b>Paused</b> · give orders (Shift + right: queue them) · Space resumes',
  fromKeep: 'from the keep',
  fromBuilding: 'from a building',
  orderLess: 'Less',
  orderMore: 'More',
  orderInf: 'Click: no limit (∞)',
  transport: 'Transport',
  transportTip: 'How much a carrier takes in one trip and how fast he goes. Higher levels: handcarts, then horse and wagon.',
  transportLevels: ['on their backs', 'handcarts', 'horse wagons'],
  carries: 'load',
  faster: 'faster',
  transportRaising: 'Improving transport',
  transportRaised: 'Transport improved',
  needsKeepLevel: 'needs keep level',
  buildingsTab: 'Buildings',
  buildGroups: { town: 'Town', food: 'Food', goods: 'Materials', arms: 'Arms & army', defence: 'Defence & roads' },
  compactBar: 'Resources: icons only, or icons with names',
  gunOrders: 'Guns: right-click an enemy wall to batter it until it breaches; a building or regiment to attack it; the ground to move. They fire standing, not on the move.',
  closeNote: 'Close',
  lastErrors: 'Errors from the last run',
  lastErrorsAbout: 'This is how the last run ended. Copy the text and paste it into a message: it helps fix the fault.',
  copyText: 'Copy',
  copied: 'Copied',
  gfxLostReload: 'The device took the graphics away. The game is kept and will be back in a moment…',
  gfxLostLoading: 'There was not enough memory for the graphics while loading. Close other tabs and apps, or choose lighter graphics.',
  gfxLostStop: 'The device took the graphics away several times in a row. The game is kept. Close other tabs and apps, then load it again.',
  gfxLostGone: 'The device took the graphics away and the browser would not keep this moment. Your earlier save is untouched.',
  tryAgain: 'Load again',
  tryVeryLow: 'Start on Minimal graphics',
  startFailed: 'The game failed to start:',
  gfxProblem: 'The graphics did not start on this device. Take a screenshot of this box and send it: it helps fix the fault.',
  listTip: 'Click: go to the next building of this kind and open its panel.',
  underConstructionShort: 'building',
  idleShort: 'idle',
  count: 'count',
  levels: 'levels',
  inYards: 'in yards',
  usesPerMin: 'uses /min (full work)',
  noBuildings: 'Nothing built yet.',
  lacks: 'lacks',
  show: 'show',
  raid: 'The enemy is in the town!',
  yardFullAlarm: 'Yard full, the carriers cannot keep up:',
  noTreesAlarm: 'No grown trees in reach of:',
  queue: 'In training',
  halt: 'Halt (H)',
  selectAll: 'Whole army (Ctrl+A)',
  unselectAll: 'Deselect (Esc)',
  unselectAllTip: 'Deselect all regiments (Esc). One regiment: the × on its card, or Ctrl + click on it; Ctrl + box deselects the regiments in the box.',
  unselectOne: 'Deselect this regiment (or Ctrl + click on it)',
  men: 'men',
  morale: 'Morale',
  fatigue: 'Fatigue',
  underConstruction: 'Building',
  working: 'Working',
  waiting: 'Waiting for input',
  pausedBuilding: 'Paused',
  maxLevel: 'Highest level',
  needsBarracksLevel: 'barracks lvl',
  needsFoundryLevel: 'foundry lvl',
  hintIdle: 'Pick a building from the list and point at the map. Click a regiment to give orders.',
  hintArmyTouch: 'Tap the map: march (two taps: run). Hold a finger and drag: front and facing. On an enemy: attack. Tap a chosen regiment or the × on its card: deselect.',
  hintArmy: 'Right click: march. Double click or B: run. Hold right and drag: line and facing. On an enemy: attack. Shift: queue. Space: pause. Ctrl+digit: group and its formation.',
  starving: 'Hunger! Production slows, taxes stop, morale falls.',
  fed: 'The town has food again.',
  routed: 'Our regiment is running!',
  rallied: 'The regiment has rallied.',
  shattered: 'Our regiment has been shattered.',
  enemyRouted: 'The enemy is running!',
  built: 'Building finished',
  recruited: 'A new regiment is ready',
  lost: 'We have lost a building',
  attackWarning: 'The enemy is at the town!',
  state: { hold: 'holding', move: 'marching', attack: 'attacking', siege: 'storming', routing: 'routing', fighting: 'fighting' },
  helpTitle: 'Controls',
  help: [
    'WASD / arrows / screen edge: move the map',
    'Mouse wheel: zoom (out to the whole map) · middle button: move the map · right drag or Q / E: turn',
    'Building: pick a building, R turns it, left button places, right button cancels · G: road',
    'Left button: select · drag: box · Shift: add · Ctrl: deselect (click or box)',
    'Right click: march / attack · double click: run · B: march or run · Ctrl + right drag: set the front',
    'H: halt · Ctrl+A: whole army · Esc: deselect / pause · F3: measurements',
    'Ctrl+1…9: keep a group · 1…9: select it (twice: camera to it) · double-click a regiment: all of its kind on screen · Ctrl+F5…F8: keep a view, F5…F8: go back to it',
    'Touch: one finger moves, two fingers zoom and turn, a tap selects, places and orders · hold and drag: the troops\' front · tap a chosen regiment: deselect',
  ],
  groupKept: 'Group kept',
  formationKept: 'Formation kept (the regiments march together in this shape) on key',
  ranksLabel: 'Ranks',
  formationLabel: 'Formation',
  formations: { line: 'Block', wedge: 'Wedge', loose: 'Open' },
  stanceLabel: 'Stance',
  stances: { normal: 'Normal', shields: 'Shields', pikeWall: 'Pike wall' },
  fireLabel: 'Shooting',
  fireAtWill: 'At will',
  fireOnOrder: 'On order',
  formationTips: {
    wedge: 'Wedge (horse): the charge 60 % harder, the defence weaker.',
    loose: 'Open order: arrows hit half as often, hand to hand it is weaker.',
    shields: 'Behind shields: half the arrow hits, a slower march, weaker blows.',
    pikeWall: 'Pike wall: the regiment stands; a charge into its front gets nothing, horse are struck twice as hard.',
    fire: 'At will: the shooters pick targets in range. On order: only what you send them against.',
  },
  saveGame: 'Save game',
  foldPanel: 'Fold / unfold the panel (more of the map)',
  confirmYes: 'Yes',
  confirmNo: 'No',
  confirmTurn: 'Turn',
  turnOneStreet: 'On the grid the door looks onto a street: here there is only one (turn the grid off with T, or pick another square)',
  hintConfirmBuild: 'build it here? Yes / No · Turn: the door another way · tap elsewhere: move it',
  benchmark: 'Benchmark',
  copy: 'Copy',
  loadGame: 'Load game',
  saved: 'Saved',
  saveFailed: 'The browser would not take the save',
  volumeLabel: 'Volume',
  ambienceLabel: 'Sounds of the land',
  musicLabel: 'Music',
  fpsLabel: 'Frames a second, at most',
  fpsNone: 'No limit',
  fullScreenLabel: 'Full screen',
  quitGame: 'Quit the game',
  edgeScrollLabel: 'Screen edge',
  lightLabel: 'Time of day',
  lights: { passing: 'Passing', morning: 'Morning', noon: 'Noon', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' },
  on: 'moves',
  off: 'no',
  viewKept: 'View kept',
  counters: {
    militia: 'Cheap home defence. Poor against any regular troops.',
    pikemen: 'Good against: horse. Poor against: archers, crossbowmen, swordsmen.',
    archers: 'Good against: foot without shields, from afar. Poor against: horse, crossbowmen.',
    swordsmen: 'Good against: pikemen, archers in melee. Poor against: landsknechts, crossbowmen.',
    landsknechts: 'Good against: horse, swordsmen. Poor against: archers and crossbowmen.',
    crossbowmen: 'Good against: armoured men (mail). Poor against: light horse.',
    lightCavalry: 'Good against: shooters, engines, men running away. Poor against: pikemen, landsknechts.',
    heavyCavalry: 'Good against: swordsmen, shooters. Poor against: pikemen, landsknechts, crossbowmen.',
    cannon: 'Good against: regiments from afar, buildings. Poor against: anyone who comes close.',
    mortar: 'Good against: walls, buildings, packed ranks. Poor against: anything close.',
    falconets: 'Good against: infantry in formation, shooters. Poor against: walls, cavalry close up.',
    culverins: 'Good against: walls, other guns, infantry from afar. Poor against: cavalry that reaches them.',
    horseGuns: 'Good against: infantry in formation, shooters, quick support. Poor against: walls, cavalry close up.',
    fieldGuns: 'Good against: columns and lines of infantry, other guns, walls. Poor against: cavalry close up.',
    musketeers: 'Good against: armoured men from afar (a ball goes through armour). Poor against: horse, anything at close quarters.',
    cuirassiers: 'Good against: musketeers, foot on the march. Poor against: pikemen, line infantry with bayonets.',
    dragoons: 'Good against: fire brought quickly where it is needed. Poor against: cuirassiers, hussars.',
    lineInfantry: 'Good against: foot and horse from the front (volley and bayonet). Poor against: guns, riflemen from afar.',
    riflemen: 'Good against: anything from afar, gun crews. Poor against: horse, melee.',
    hussars: 'Good against: shooters, guns, men running away. Poor against: line infantry in formation.',
  },
  paceLabel: 'Pace',
  paceWalk: 'March',
  paceRun: 'Run',
  paceTip: 'March or run (B): at once for the selected regiments on the move, and for the next orders. Running is faster but tires the men (the thin bar under morale), and tired men fight worse. Two quick clicks always run; an attack closes at the run.',
  paceWalkNow: 'Orders: at the march',
  paceRunNow: 'Orders: at the run',
  runningState: 'running',
  updateReady: 'A new version of the game is downloaded — it starts next time.',
  offlineReady: 'Offline: ready — the game plays without the internet',
  offlineLoading: 'Offline: downloading the game to this device {p}% — keep it open online',
  offlineUnpacking: 'Saving the game to the disk: {p}%',
  offlineUpdating: 'Offline: ready · downloading the new version {p}%',
  offlineFailed: 'Offline: download interrupted — it will finish when the internet is back',
  updateNow: 'Restart now',
  menu: 'Menu',
  speed: 'Speed',
  makes: 'makes',
  from: 'from',
  taxes: 'tax',
  rations: 'rations/min',
  trains: 'Trains',
  road: 'Road (G)',
  roadAbout: 'People walk faster on a road and take it by themselves. Click two buildings: the way lays itself out. Costs stone.',
  people: 'People',
  free: 'free',
  residents: 'residents',
  stores: 'Stores',
  yard: 'Yard',
  fields: 'Fields',
  hintBuild: 'Left button: place · R: turn · T: grid · right button / Esc: cancel · Shift: place more',
  hintBuildTouch: 'Tap the map where it should stand, then confirm · the same building in the menu: cancel',
  grid: 'Grid',
  gridTip: 'A town on a chessboard: buildings 16 m apart in blocks of 2×2, streets (4 m) between the blocks. Doors face a street (R picks the corner\'s other street). A road holds to doors and streets by itself and runs between the plots. Off: buildings and roads anywhere, roads straight.',
  gridOn: 'on',
  gridOff: 'off',
  hintRoadStart: 'Road: point at the start of a stretch. Right button / Esc / “Road” again: stop laying roads.',
  hintRoadEnd: 'Road: point at the end of the stretch (with Shift the next stretch starts there). Right button / Esc / “Road” again: drop the start.',
  roadCost: 'stone',
  hintWayStart: 'Road: point at its start: a building, a street or open ground. It finds the door itself. Grid off (T): a straight line.',
  hintWayEnd: 'Road: point at its end. The way lays itself out (Shift: go on from there).',
  hintWayNearest: 'Road: click this building again to join it to the nearest street.',
  wayThere: 'There is a road here already.',
  street: 'street',
  streetLater: 'not enough stone: laid by itself when the stone comes',
  turnLeft: 'Turn the map left (Q)',
  turnRight: 'Turn the map right (E)',
  work: { working: 'Working', building: 'Building', paused: 'Paused', noWorker: 'No worker', noInput: 'Waiting for input', yardFull: 'Yard full — waiting for carriers', noTrees: 'No grown trees in reach — waiting for the saplings', orderDone: 'Order filled — waiting for the next', waiting: 'Waiting' },
  recruits: 'recruits on their way',
  rearm: 'Re-arm',
  rearmed: 'Regiment re-armed',
  rearmingState: 're-arming',
  builtCount: 'standing',
  marketLevelNote: 'Each level of the market brings the buying and selling prices closer.',
  gain: {
    next: 'Next level',
    pace: 'work pace ×{a} → ×{b}',
    residents: 'residents {a} → {b}',
    strips: 'field strips {a} → {b}',
    units: 'new units: {a}',
    market: 'sells for {a} → {b}, buys for {c} → {d} of worth',
    morale: 'regiments\' morale +{a} → +{b}',
    reach: 'reach to houses {a} → {b} m',
    tower: 'shooters {a} → {b}, reach from the top +{c} → +{d} m',
    storehouse: 'loading {a} → {b} s, carriers take it as {c} m nearer',
    gold: 'gold from the town +{a} → +{b} %',
    workshops: 'workshops faster by {a} → {b} %',
    hp: 'hit points {a} → {b}',
  },
  risingCount: 'being built',
  limberingState: 'limbering up',
  unlimberingState: 'unlimbering',
  reinforce: 'Reinforce',
  reinforceTip: 'Fills the regiment to full strength: gold and arms for every new man, the men come from the town. They dilute its experience; a fallen captain is replaced by one of them.',
  reinforced: 'Regiment reinforced',
  reinforcingState: 'awaiting new men',
  ranks3: ['green', 'seasoned', 'veterans'],
  rankTip: 'Experience grows with every enemy brought down: seasoned men and veterans fight better, shoot straighter and are harder to break.',
  captain: 'captain',
  noCaptain: 'no captain',
  captainFell: 'A regiment\'s captain has fallen',
  promoted: 'A regiment has gained experience',
  unpaid: 'No gold for pay: the army loses heart',
  paid: 'Pay is being met again',
  payTip: 'pay',
  atKeep: 'at the keep, no barracks needed',
  wall: 'Wall',
  wallAbout: 'A stone wall drawn from point to point. It stops everyone; the enemy batters it down, engines faster. Your men pass through its gates.',
  hintWallStart: 'Wall: point at the start of a stretch. Right button / Esc / “Wall” again: stop building walls.',
  hintWallEnd: 'Wall: point at the end of the stretch (with Shift the next stretch starts there). Right button / Esc / “Wall” again: drop the start.',
  gate: 'Gate',
  gateAbout: 'A gate (10 m): your people and soldiers pass through it; to the enemy it is wall, and stronger. Click your own wall, or set it alone on open ground (R turns it) and draw the wall up to it later.',
  hintGate: 'Gate: click your own wall or open ground. Right button / Esc: done.',
  hintGateAlone: 'The gate stands by itself (+ stone for its wall); R turns it. Draw the wall up to it later.',
  garrison: 'Garrison',
  ungarrison: 'Bring the garrison out',
  garrisoned: 'Shooters have manned the tower',
  wallBroken: 'The wall is breached!',
  points: { mine: 'Rich mine', quarry: 'Field quarry', village: 'Village' },
  pointAbout: 'stand a regiment by it for 20 s with no enemy near and it pays',
  pointTaken: 'We took:',
  pointLost: 'The enemy took:',
  nobodys: 'no one\'s',
  taking: 'taking',
  siege: {
    label: 'For walls',
    ladders: 'Ladders',
    laddersTip: 'The regiment halts and makes ladders. Then right-click the enemy\'s wall: it raises them and goes over. Any foot of yours may follow up the same ladders.',
    ram: 'Ram',
    ramTip: 'The regiment halts and makes a ram under a roof. Then right-click the enemy\'s gate or wall: it breaks it in. Slow on the march; the roof stops part of the arrows.',
    drop: 'Leave it',
    dropTip: 'Leaves the ladders or the ram behind and goes on at its own pace.',
    making: 'making',
    withLadders: 'carrying ladders',
    withRam: 'pushing a ram',
    raising: 'raising ladders',
    ramming: 'ramming',
    onWall: 'on the wall',
    ready: 'Ready: right-click the enemy\'s wall',
    laddersUp: 'The ladders are up, the men are going over',
    enemyLadders: 'The enemy is raising ladders!',
    laddersDown: 'Ladders thrown down',
    goingUp: 'They are going up on the wall',
    noPost: 'No room left on this wall',
    ownWall: 'Wall (yours). Right-click with foot selected: up on the wall; shooters reach further from there and are covered',
    enemyWall: 'Wall (enemy). Right-click: guns batter it, foot storms it with ladders or a ram',
    gate: 'Gate',
  },
  hover: { stone: 'Stone outcrop — put a quarry beside it', ore: 'Iron ore — put a mine beside it', forest: 'Forest — a woodcutter at its edge', lake: 'Lake — a fisher on the bank', mountain: 'Mountains — impassable', crag: 'Crags — go round them', enemy: 'enemy', yours: 'yours' },
};

function pickLang(): Lang {
  const asked = new URLSearchParams(location.search).get('lang');
  if (asked === 'pl' || asked === 'en') return asked;
  return navigator.language.toLowerCase().startsWith('pl') ? 'pl' : 'en';
}

export const LANG: Lang = pickLang();
export const T: Strings = LANG === 'pl' ? pl : en;
