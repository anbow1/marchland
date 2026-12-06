import { CAMPAIGN, MAP, POINTS, TOWN } from '../src/config.ts';
import { LAYOUTS } from '../src/sim/layout.ts';
import type { ResourceId } from '../src/sim/types.ts';
import { GOOD_PL } from './docs.ts';

// blueprint/MAPS.md: every map of the game, its numbers read from src/config.ts and its picture drawn from the
// terrain functions themselves (npm run maps → blueprint/maps/<layout>.png). Polish, like the rules.

const NAMES: Record<(typeof LAYOUTS)[number], { name: string; text: string }> = {
  field: {
    name: 'Otwarte pole',
    text: 'Pierwsza i najprostsza: pagórki, kępy lasu, dwie szare góry w rogach, których żadna strona nie zajmuje, cztery skałki na flankach pola. Między zamkami pas otwartego pola (bez drzew, niższe pagórki) — tam spotykają się linie.',
  },
  river: {
    name: 'Przeprawa',
    text: 'Pole przecina rzeka (nieprzechodnia), wygięta wzdłuż linii między pagórkami. Przejść są trzy: grobla na środku i dwa brody na liniach pagórków; na każdym stoi punkt do zajęcia. Kampania: misje 1–2.',
  },
  forest: {
    name: 'Bór',
    text: 'Las prawie wszędzie: polana wokół każdego zamku i wąska przecinka między nimi. Las spowalnia wojsko i osłania przed strzałami, więc bitwa toczy się w przecince albo w lesie z karami.',
  },
  valley: {
    name: 'Dolina',
    text: 'Dwa grzbiety gór wzdłuż drogi między zamkami, na końcu przełęcz między dwoma ostrogami. Flanki zamknięte, wszystko idzie doliną. Kampania: misje 3–4.',
  },
  fortress: {
    name: 'Twierdza',
    text: 'Zamek komputera na płaskowyżu, w dwóch pierścieniach murów (zewnętrzny i wewnętrzny), z donżonem; bez jeziora, bez złóż na płaskowyżu, las odsunięty. Tylko kampania: misje 5–6 (oblężenie).',
  },
  triangle: {
    name: 'Trzech panów',
    text: 'Większa mapa i trzy zamki w trójkącie (gracz na południu), każdy z każdym. Punkty do zajęcia naprzeciw każdego zamku, między dwoma pozostałymi. Upadły zamek komputera wypada z gry, wygrywa ostatni.',
  },
};

const POINT_PL: Record<string, string> = { mine: 'bogata kopalnia', quarry: 'kamieniołom w polu', village: 'wieś' };

export function mapsDoc(): string {
  const f = CAMPAIGN.fortress;
  const v = MAP.valley;
  const sites = MAP.startSites.map(([x, z], i) => `${i + 1}. (${x}, ${z})`).join(' · ');
  const points = POINTS.list
    .map((p) => {
      const gives = Object.entries(p.perMinute)
        .map(([good, n]) => `${n} ${GOOD_PL[good as ResourceId]}`)
        .join(', ');
      return `${POINT_PL[p.kind] ?? p.kind} (${p.sideM} m w bok od środka; ${gives} na minutę)`;
    })
    .join(' · ');
  const sections = LAYOUTS.map((layout) => {
    const { name, text } = NAMES[layout];
    return `### ${name} (\`${layout}\`)

![${name}](maps/${layout}.png)

${text}
`;
  }).join('\n');
  return `# Marchland — plansze (mapy)

> Generowany z \`src/config.ts\` przez \`npm run docs\` (tools/mapsDoc.ts); obrazki przez \`npm run maps\`
> (tools/mapImages.ts) z tych samych funkcji terenu, na których gra się toczy (\`src/sim/terrain.ts\`).

## Jak powstaje plansza

Nic nie jest rysowane ręcznie: cała mapa wynika z kilku liczb i z miejsca zamku gracza.

1. **Kwadrat** ${MAP.sizeM} × ${MAP.sizeM} m wokół początku układu (Trzech panów: 860 × 860 m). Obrazek: 1 piksel = 1 m,
   oś x w prawo, oś z w dół.
2. **Zamek gracza** w jednym z trzech miejsc do wyboru przed grą: ${sites}. Zamek przeciwnika stoi zawsze w tym
   samym miejscu obróconym o pół koła wokół środka (Trzech panów: trzy zamki ${MAP.triangleRadiusM} m od środka, co
   trzecią część koła) — mapa jest uczciwa, bo każda strona ma to samo.
3. **Teren** (\`heightAtM\`): pagórki (szum fBm o wysokości ${MAP.hillHeightM} m, drobne fałdy ${MAP.foldHeightM} m), dwa
   wzgórza po bokach pola (${MAP.knollHeightM} m, promień ${MAP.knollRadiusM} m, ${MAP.knollOffsetM} m od środka), pole
   między zamkami niższe (×${MAP.fieldReliefFactor}). Wokół zamku płasko do ${MAP.townFlatRadiusM} m, potem łagodnie do
   ${MAP.townBlendRadiusM} m. Ziarno terenu: ${MAP.terrainSeed}.
4. **Góry i skałki:** dwa szare masywy w rogach, których nie trzyma żadne miasto (${MAP.mountainOffsetM} m od środka na
   każdej osi, promień ${MAP.mountainRadiusM} m, wysokość ${MAP.mountainHeightM} m; w środkowych ${Math.round(MAP.mountainBlockShare * 100)} %
   promienia urwisko — nie da się tam wejść, budować ani kłaść drogi) i cztery skałki na flankach pola (promień
   ${MAP.cragRadiusM} m, wysokość ${MAP.cragHeightM} m).
5. **Jezioro każdej strony** ${TOWN.lakeForwardM} m przed zamkiem i ${TOWN.lakeSideM} m w bok, promień ${TOWN.lakeRadiusM} m, głębokość
   ${TOWN.lakeDepthM} m (rybak).
6. **Złoża:** kamień i ruda po obu stronach zamku (promień ${TOWN.depositRadiusM} m) i drugie złoże na flance, na skraju
   zasięgu (ruda u gracza, kamień u komputera).
7. **Las** (\`forestCoverAt\`): plamy z szumu, nie bliżej niż ${MAP.forestClearRadiusM} m od zamku, nie na polu między zamkami
   (pas ${MAP.fieldHalfWidthM} m w każdą stronę od osi), nie na jeziorach, złożach, urwiskach i wokół punktów. Wycięty las
   jest zwykłym polem.
8. **Punkty do zajęcia** na linii w poprzek pola: ${points}.
9. Po tym wszystkim gra stawia drzewa (\`src/sim/trees.ts\`), a każde miasto rośnie na siatce ${TOWN.gridM} m wokół swojego
   zamku (zasięg ${TOWN.territoryRadiusM} m, pola i winnice do ${TOWN.fieldTerritoryRadiusM} m).

Układ wybiera się adresem strony (\`?map=river&start=1\`) albo zmienną \`MARCHLAND_MAP\` / \`MARCHLAND_START\` w narzędziach.

## Liczby układów

| Układ | Co zmienia |
|---|---|
| Przeprawa | rzeka szeroka na ${MAP.riverHalfWidthM * 2} m, głęboka ${MAP.riverDepthM} m, brzegi ${MAP.riverBankM} m, wygięta o ${MAP.riverBendM} m; grobla i brody szerokie na ${MAP.crossingHalfM * 2} m, woda w brodzie ${MAP.fordDepthM} m |
| Bór | polana wokół zamku ${MAP.forestLayoutClearingM} m, przecinka szeroka na ${MAP.forestRideHalfWidthM * 2} m |
| Dolina | grzbiety ${v.ridgeSideM} m w bok od drogi, od ${v.fromM} do ${v.toM} m wzdłuż niej, szczyt co ${v.everyM} m (promień ${v.radiusM} m, wysokość ${v.heightM} m); przełęcz ${v.passAtM} m od środka, ostrogi ${v.passSideM} m w bok (promień ${v.passRadiusM} m) |
| Twierdza | płaskowyż płaski do ${MAP.fortressFlatRadiusM} m, opada do ${MAP.fortressBlendRadiusM} m, wyniesiony o ${MAP.fortressRiseM} m; las nie bliżej niż ${MAP.fortressClearM} m; mur zewnętrzny ${f.outer.halfWidthM * 2} m szeroki, ${f.outer.frontM} m do przodu i ${f.outer.backM} m do tyłu od zamku; wewnętrzny ${f.inner.halfWidthM * 2} m, ${f.inner.frontM} / ${f.inner.backM} m; donżon ${f.donjonHalfM * 2} m, mury ×${f.wallHpFactor} wytrzymałości |
| Trzech panów | mapa 860 m, zamki ${MAP.triangleRadiusM} m od środka; punkty naprzeciw każdego zamku, w 42 % jego odległości od środka |

## Plansze

Legenda: niebieskie koło — zamek gracza; czerwone i złote — komputery; puste niebieskie pierścienie — pozostałe
miejsca do wyboru dla zamku gracza; białe romby — punkty do zajęcia; żółte pierścienie — przejścia przez rzekę;
szare — urwiska gór i skałek; jasne plamy — złoże kamienia, rdzawe — rudy; ciemnozielone — las; niebieskie —
woda; ciemne linie — mury twierdzy. Cieniowanie: światło z północnego zachodu.

${sections}`;
}
