# Marchland — plansze (mapy)

> Generowany z `src/config.ts` przez `npm run docs` (tools/mapsDoc.ts); obrazki przez `npm run maps`
> (tools/mapImages.ts) z tych samych funkcji terenu, na których gra się toczy (`src/sim/terrain.ts`).

## Jak powstaje plansza

Nic nie jest rysowane ręcznie: cała mapa wynika z kilku liczb i z miejsca zamku gracza.

1. **Kwadrat** 680 × 680 m wokół początku układu (Trzech panów: 860 × 860 m). Obrazek: 1 piksel = 1 m,
   oś x w prawo, oś z w dół.
2. **Zamek gracza** w jednym z trzech miejsc do wyboru przed grą: 1. (-232, 232) · 2. (-236, 140) · 3. (-140, 236). Zamek przeciwnika stoi zawsze w tym
   samym miejscu obróconym o pół koła wokół środka (Trzech panów: trzy zamki 320 m od środka, co
   trzecią część koła) — mapa jest uczciwa, bo każda strona ma to samo.
3. **Teren** (`heightAtM`): pagórki (szum fBm o wysokości 13 m, drobne fałdy 2.2 m), dwa
   wzgórza po bokach pola (15 m, promień 48 m, 105 m od środka), pole
   między zamkami niższe (×0.5). Wokół zamku płasko do 26 m, potem łagodnie do
   85 m. Ziarno terenu: 7.
4. **Góry i skałki:** dwa szare masywy w rogach, których nie trzyma żadne miasto (215 m od środka na
   każdej osi, promień 92 m, wysokość 80 m; w środkowych 70 %
   promienia urwisko — nie da się tam wejść, budować ani kłaść drogi) i cztery skałki na flankach pola (promień
   17 m, wysokość 16 m).
5. **Jezioro każdej strony** 70 m przed zamkiem i 62 m w bok, promień 27 m, głębokość
   2.4 m (rybak).
6. **Złoża:** kamień i ruda po obu stronach zamku (promień 9 m) i drugie złoże na flance, na skraju
   zasięgu (ruda u gracza, kamień u komputera).
7. **Las** (`forestCoverAt`): plamy z szumu, nie bliżej niż 66 m od zamku, nie na polu między zamkami
   (pas 46 m w każdą stronę od osi), nie na jeziorach, złożach, urwiskach i wokół punktów. Wycięty las
   jest zwykłym polem.
8. **Punkty do zajęcia** na linii w poprzek pola: bogata kopalnia (105 m w bok od środka; 8 ruda żelaza na minutę) · kamieniołom w polu (-105 m w bok od środka; 10 kamień na minutę) · wieś (0 m w bok od środka; 15 złoto, 6 zboże na minutę).
9. Po tym wszystkim gra stawia drzewa (`src/sim/trees.ts`), a każde miasto rośnie na siatce 16 m wokół swojego
   zamku (zasięg 280 m, pola i winnice do 340 m).

Układ wybiera się adresem strony (`?map=river&start=1`) albo zmienną `MARCHLAND_MAP` / `MARCHLAND_START` w narzędziach.

## Liczby układów

| Układ | Co zmienia |
|---|---|
| Przeprawa | rzeka szeroka na 16 m, głęboka 2.4 m, brzegi 22 m, wygięta o 22 m; grobla i brody szerokie na 20 m, woda w brodzie 0.25 m |
| Bór | polana wokół zamku 105 m, przecinka szeroka na 24 m |
| Dolina | grzbiety 175 m w bok od drogi, od -190 do 170 m wzdłuż niej, szczyt co 52 m (promień 62 m, wysokość 46 m); przełęcz 225 m od środka, ostrogi 112 m w bok (promień 58 m) |
| Twierdza | płaskowyż płaski do 100 m, opada do 165 m, wyniesiony o 7 m; las nie bliżej niż 125 m; mur zewnętrzny 124 m szeroki, 56 m do przodu i 56 m do tyłu od zamku; wewnętrzny 84 m, 30 / 40 m; donżon 34 m, mury ×2 wytrzymałości |
| Trzech panów | mapa 860 m, zamki 320 m od środka; punkty naprzeciw każdego zamku, w 42 % jego odległości od środka |

## Plansze

Legenda: niebieskie koło — zamek gracza; czerwone i złote — komputery; puste niebieskie pierścienie — pozostałe
miejsca do wyboru dla zamku gracza; białe romby — punkty do zajęcia; żółte pierścienie — przejścia przez rzekę;
szare — urwiska gór i skałek; jasne plamy — złoże kamienia, rdzawe — rudy; ciemnozielone — las; niebieskie —
woda; ciemne linie — mury twierdzy. Cieniowanie: światło z północnego zachodu.

### Otwarte pole (`field`)

![Otwarte pole](maps/field.png)

Pierwsza i najprostsza: pagórki, kępy lasu, dwie szare góry w rogach, których żadna strona nie zajmuje, cztery skałki na flankach pola. Między zamkami pas otwartego pola (bez drzew, niższe pagórki) — tam spotykają się linie.

### Przeprawa (`river`)

![Przeprawa](maps/river.png)

Pole przecina rzeka (nieprzechodnia), wygięta wzdłuż linii między pagórkami. Przejść są trzy: grobla na środku i dwa brody na liniach pagórków; na każdym stoi punkt do zajęcia. Kampania: misje 1–2.

### Bór (`forest`)

![Bór](maps/forest.png)

Las prawie wszędzie: polana wokół każdego zamku i wąska przecinka między nimi. Las spowalnia wojsko i osłania przed strzałami, więc bitwa toczy się w przecince albo w lesie z karami.

### Dolina (`valley`)

![Dolina](maps/valley.png)

Dwa grzbiety gór wzdłuż drogi między zamkami, na końcu przełęcz między dwoma ostrogami. Flanki zamknięte, wszystko idzie doliną. Kampania: misje 3–4.

### Twierdza (`fortress`)

![Twierdza](maps/fortress.png)

Zamek komputera na płaskowyżu, w dwóch pierścieniach murów (zewnętrzny i wewnętrzny), z donżonem; bez jeziora, bez złóż na płaskowyżu, las odsunięty. Tylko kampania: misje 5–6 (oblężenie).

### Trzech panów (`triangle`)

![Trzech panów](maps/triangle.png)

Większa mapa i trzy zamki w trójkącie (gracz na południu), każdy z każdym. Punkty do zajęcia naprzeciw każdego zamku, między dwoma pozostałymi. Upadły zamek komputera wypada z gry, wygrywa ostatni.
