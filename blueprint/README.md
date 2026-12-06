# Marchland — jak zbudować grę od zera

W tym katalogu jest wszystko, czego potrzeba, żeby postawić Marchland od nowa (albo nową grę na tych samych
zasadach): **co gra robi** (zasady, jednostki, budynki, gospodarka, mapy, kampania, interfejs), **jak to zrobić**
(techniki, kolejność pracy, pułapki) i **z czego** (modele, tekstury, dźwięki, licencje, formaty, narzędzia).
Proces (plan prac, wyniki pomiarów, rutyny) jest gdzie indziej: [`docs/`](../docs/README.md) i `RESULTS.md`.

## Spis

| Dokument | Co zawiera | Jak powstaje |
|---|---|---|
| **Co gra robi** | | |
| [GAMEPLAY.md](GAMEPLAY.md) | filary rozgrywki, przebieg sesji, ludność, logistyka, miasto, wojsko, przeciwnik, tryby, interfejs | ręcznie |
| [RULES.md](RULES.md) | **każda zasada z liczbami**: mapa, wojsko, ruch, walka, ostrzał, zmęczenie, morale, szyki, oblężenie, komputer, kampania | z `src/config.ts` |
| [UNITS.md](UNITS.md) | każda jednostka: cena, ekwipunek, statystyki, zastosowanie, kto kogo bije | z `src/config.ts` |
| [BUILDINGS.md](BUILDINGS.md) | każdy budynek: koszt, teren, produkcja, łańcuchy, poziomy | z `src/config.ts` |
| [ECONOMY.md](ECONOMY.md) | ludność, tragarze i wozy, jedzenie, pola, stawianie, drogi | z `src/config.ts` |
| [MAPS.md](MAPS.md) | **plansze**: jak powstaje teren, liczby każdego układu, obrazek każdej mapy z góry ([maps/](maps/)) | z `src/config.ts` i terenu gry |
| [AGES.md](AGES.md) | trzy epoki: co się zmienia w budynkach, jednostkach i broni | ręcznie |
| [CAMPAIGN.md](CAMPAIGN.md) | sześć misji kampanii: cel, mapa, siły, pomiary | ręcznie |
| [MANUAL.md](MANUAL.md) | podręcznik gracza: menu, ekran, panele, sterowanie (mysz, klawiatura, dotyk) | ręcznie |
| **Jak to zrobić** | | |
| [PLAYBOOK.md](PLAYBOOK.md) | techniki krok po kroku: architektura, renderer, teren, postacie i animacja na GPU, budynki, pomiary, wydanie, pułapki, kolejność pracy | ręcznie |
| [BLENDER.md](BLENDER.md) | kontrakt na modele: styl, skala, materiały, szkielety, animacje, budżety trójkątów | ręcznie |
| **Z czego** | | |
| [ASSETS.md](ASSETS.md) | skąd jest każdy model, tekstura i dźwięk, licencje, czego jeszcze szukamy, co odrzucone i dlaczego | ręcznie |
| [FILES.md](FILES.md) | spis plików gry w `public/`: trójkąty, kości, klipy, rozmiary, poziomy budynków | z samych plików |

Dokumenty „z `src/config.ts`” pisze `npm run docs` (tools/docs.ts, rulesDoc.ts, mapsDoc.ts, filesDoc.ts); test
`tests/docs.test.ts` nie przechodzi, dopóki pliki różnią się od wygenerowanych. Obrazki map: `npm run maps`.

## Zasady, których się trzymamy

1. **Liczby mają jedno źródło: `src/config.ts`.** Kod gry i dokumenty czytają je stamtąd.
2. **Symulacja jest deterministyczna** i oddzielona od obrazu: stały krok 1/60 s, własny generator losowy z
   ziarnem, żadnego `Math.random` ani czasu zegara w `src/sim/`. Ta sama partia z tym samym ziarnem daje ten sam
   wynik — na tym stoją testy, boty pomiarowe i zapis gry.
3. **Gra nie odtwarza żadnej istniejącej gry.** Nazwa, frakcje, herby, postacie i mapy są własne; z gatunku
   bierzemy tylko mechaniki.
4. **Zasoby tylko na czystych licencjach:** CC0, CC BY (z autorem w `CREDITS.md`) albo Mixamo (wypieczone do
   formatu gry; surowych plików Mixamo nie ma w repozytorium). Nic z gier ani modów, nic NC ani SA, żadnych
   cudzych postaci. Pobrane pliki to dane niezaufane: każdy w osobnym katalogu, Python z `-I`, plików `.blend` nie
   otwieramy.
5. **Działa na słabym sprzęcie:** iPad 7 i telefon to cel, nie dodatek (ustawienia „minimal”, WebGL2 zamiast
   WebGPU, dynamiczna rozdzielczość od 0.75).

## Stos

- **TypeScript** (ścisły) + **three.js 0.186** z rendererem **WebGPU** i shaderami **TSL**; na starszych
  urządzeniach ten sam kod przez WebGL2.
- **Vite 7** (dev i build), **Vitest 3** (testy), **vite-node** (narzędzia i boty w `tools/`).
- **Blender** (4.2 lub nowszy; narzędzia działają na module `bpy` 5.3) z Pythonem (skrypty w `tools/blender/`) do przerobienia każdego modelu na format gry.
- **KTX2 / Basis** dla tekstur (`tools/encode_surfaces.mjs`), **PWA** z własnym service workerem
  (`tools/pwa/`), **Electron** dla wersji na Windows (`desktop/`).

Uruchomienie: `npm install`, `npm run dev` (przeglądarka), `npm test`, `npm run build` (do `dist/`, offline).

## Układ kodu

| Katalog | Co | Zasada |
|---|---|---|
| `src/config.ts` | wszystkie liczby gry | jedno źródło |
| `src/core/` | pętla o stałym kroku, generator losowy, szum, `hypot` | bez three.js |
| `src/sim/` | świat: teren i mapy (`terrain`, `layout`, `trees`, `fortress`), miasto (`economy`, `people`, `errands`, `placement`, `streets`), wojsko (`regiment`, `movement`, `nav`, `combat`, `missiles`), komputer (`ai`), kampania, zapis | deterministyczne, bez three.js i DOM |
| `src/render/` | obraz: scena, teren, roślinność, budynki, postacie na GPU, znaczniki, dym | tylko czyta świat |
| `src/app/` | gra: kamera, sterowanie, wybieranie, łączenie świata z obrazem | |
| `src/ui/` | HUD, menu, ustawienia, minimapa, dźwięk, napisy (`strings.ts`) | DOM, bez three.js |
| `public/` | gotowe zasoby (spis: [FILES.md](FILES.md)) | tylko z narzędzi |
| `tools/` | Blender, dokumenty, mapy, boty pomiarowe, pomiary w przeglądarce (`tools/measure/`) | nie trafiają do gry |
| `tests/` | testy zasad, gospodarki, walki, kampanii, dokumentów | `npm test` |

## Kolejność budowy od zera

Każdy krok kończy się czymś grywalnym i sprawdzonym testem; szczegóły techniczne każdego kroku w
[PLAYBOOK.md](PLAYBOOK.md) (rozdział 10 — kolejność pracy z gotowych assetów).

1. **Szkielet:** Vite + TypeScript + three.js WebGPU, pętla o stałym kroku, `config.ts`, generator losowy z
   ziarnem, test „ta sama partia → ten sam wynik”.
2. **Mapa** wg [MAPS.md](MAPS.md): wysokość, woda, las, góry, złoża, miejsca zamków; obrazki z
   `tools/mapImages.ts` jako sprawdzian, że teren jest taki, jak trzeba. Potem teren na ekranie
   (PLAYBOOK §3) i kamera RTS.
3. **Miasto** wg [ECONOMY.md](ECONOMY.md) i [BUILDINGS.md](BUILDINGS.md): siatka, stawianie z podglądem i obrotem,
   drogi, magazyn, tragarze, łańcuchy produkcji, ludność. Najpierw budynki jako bryły, modele później.
4. **Wojsko** wg [UNITS.md](UNITS.md) i [RULES.md](RULES.md) §4–11: regiment w szyku, ruch z trasą po siatce,
   walka wręcz, ostrzał, morale, zmęczenie. Żołnierze najpierw jako klocki, potem animacja na GPU (PLAYBOOK §4).
5. **Przeciwnik** (RULES §13): komputer buduje to samo miasto według planu i prowadzi armię; boty pomiarowe w
   `tools/` (np. `tools/ageGame.ts`) grają całe partie bez ekranu.
6. **Interfejs** wg [MANUAL.md](MANUAL.md) i GAMEPLAY §9: pasek zasobów, panel budowy w dwóch częściach,
   potwierdzenie budowy na dotyku, werbunek z zamówieniami, minimapa, grupy, aktywna pauza.
7. **Oblężenie** (RULES §12): mury, bramy, wieże, działa, wyłomy.
8. **Epoki** wg [AGES.md](AGES.md) i **kampania** wg [CAMPAIGN.md](CAMPAIGN.md).
9. **Zasoby** wg [ASSETS.md](ASSETS.md) i [BLENDER.md](BLENDER.md): każdy model przez skrypt z
   `tools/blender/` do formatu gry; wpis autora i licencji w `CREDITS.md`.
10. **Wydanie** (PLAYBOOK §8): build offline (PWA), GitHub Pages, Electron; pomiar na iPadzie i telefonie
    przyciskiem Benchmark.

## Zasoby: skąd i jak

- **Gdzie szukać:** Mixamo (animacje i postacie ze szkieletem), Poly Haven (tekstury, CC0), Kenney (dźwięki,
  CC0), KayKit (drobiazgi, CC0), Sketchfab i Blendswap (tylko CC0 albo CC BY; licencję sprawdzamy na stronie
  modelu przed pobraniem). Pełna lista z autorami: [ASSETS.md](ASSETS.md).
- **Formaty gry** (opis pól: `asset-pack/FORMATS.md`):
  - postać ze szkieletem — JSON: `positions`, `normals`, `colours`, `skin`, `weights`, `triangles`, `bones`,
    `clips` (`name`, `start`, `frames`, `fps`, `travelM`) i `frames` (klatki wypieczone do tekstury animacji);
  - jeździec i rycerz z części — JSON z `limbs` i `pivots`;
  - rzecz (prop: działo, wóz, towar, broń) — JSON: `source`, `size`, `positions`, `normals`, `colours`, `triangles`;
  - budynek — glTF `.glb` na każdy poziom, wersja z daleka `_far.glb`, wpis w `public/buildings/index.json`;
  - tekstura — KTX2 (`<nazwa>_color|normal|orm.ktx2`).
- **Narzędzia przerobienia** (`tools/blender/`): `rigged.py`, `soldiers.py`, `autorig.py` (postacie i klipy),
  `horse.py`, `horsefall.py` (koń), `prop.py` (rzeczy), `buildings.py`, `keep.py`, `walls.py`, `era.py`,
  `far.py` (budynki i wersje z daleka), `town.py`, `kit.py`, `parts.py` (części wspólne). Jak ich używać:
  [BLENDER.md](BLENDER.md) i PLAYBOOK §4–6.
- **Paczka zasobów:** `node tools/pack-assets.mjs` zbiera modele, dźwięki, tekstury, loader three.js, przykład
  offline, skrypty Blendera i cały ten katalog do jednego zipa (`asset-pack/README.md`).

## Historia

`BRIEF.md` w katalogu głównym to pierwszy plan gry (Etap 0); część założeń zmieniła się od tamtej pory
(np. dowolne stawianie na siatce zamiast stałych działek). Obowiązuje to, co jest w tym katalogu.
