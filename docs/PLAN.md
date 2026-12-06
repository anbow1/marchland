# Marchland — pełny plan: co zostało

Pisany ręcznie, stan na 1.12.2026. Jedno miejsce z całą pracą, która została: co czeka na właściciela projektu,
co można robić od razu i w jakiej kolejności. Szczegóły są w dokumentach, do których prowadzą odnośniki.
Zrobione rzeczy opisują [MANUAL.md](../blueprint/MANUAL.md) (jak grać) i [../RESULTS.md](../RESULTS.md) (dziennik z pomiarami).
Wszystko, co opisuje samą grę (zasady, jednostki, budynki, plansze, zasoby, techniki) — w [`blueprint/`](../blueprint/README.md).

## 1. Gdzie jesteśmy

| Kamień ([GAMEPLAY.md §10](../blueprint/GAMEPLAY.md)) | Stan |
|---|---|
| M1, M1b, M1c — żywe miasto, fachy, wieże i mury | ✔ |
| M2 — bitwa v2 (szyki, postawy, weterani, kapitan, żołd, uzupełnienia, wzniesienia, aktywna pauza, pasek oddziałów) | ✔ |
| M3 — mapa ma znaczenie (punkty, poziomy zamku, układy: pole, przeprawa, bór, dolina, Trzech panów) | ✔ |
| M4 — obraz (postacie z Mixamo na GPU, konie, wozy, las, trawa, budynki z modeli, etapy budowy) | ✔ |
| M5 — przeciwnik i tryby (charaktery, kontry, Obrona, samouczek) | ✔ |
| M6 — telefon i wydanie (KTX2, ustawienia, zapis, PWA, Windows) | ✔ poza pomiarem na telefonie (W5) |
| M7 — epoki | zasady ✔, pojedynki i epoka na start ✔; wszystkie jednostki epok z modeli ✔; przodek i pole ostrzału dział ✔; budynki epok ✔ (30.11, z własnego zestawu) |
| Kampania — sześć misji | ✔ grywalne ([CAMPAIGN.md](../blueprint/CAMPAIGN.md)); drobiazgi w §3.5 |
| Miasto — szachownica, ulice od skrzyżowania do skrzyżowania, polne drogi, ulice gracza na później | ✔ |

## 2. Czeka na właściciela projektu

| # | Co | Po co |
|---|---|---|
| W0 | ~~Pages, Marchland.exe, `anbow1/FPS` prywatne~~ — zrobione (1.12) | — |
| W1 | ~~Działa z XVII w. i obsługa~~ — zrobione 27.11: falkonet, kolubryna (hongipo), działa konne (12-funtówka); obsługa z artylerzysty 1815 | — |
| W2 | ~~Broń i tarcze~~ — zrobione 30.11 (pika, włócznia, kopia, szabla, dwie tarcze); halabarda niepotrzebna: halabardników zastąpili lancknechci z piką (30.11) | — |
| W3 | ~~Budynki epok~~ — zrobione 30.11 z własnego zestawu (gotowych modeli nie było): rusznikarnia, prochownia, ratusz, manufaktura; poziomy 4–5 z przodem epoki, cegła i łupek z Poly Haven. Zostało opcjonalnie: modele z innym układem brył | — |
| W4 | ~~Kłus konia i przodek~~ — zrobione 30.11 (z mediveal-village) | — |
| W5 | Pomiar na urządzeniach: Tab S2 (5–8 fps, ogranicza GPU; odłożony) i iPad 7 (16–19 fps w teście, w grze płynnie) zmierzone 4.12 (RESULTS). Zostało opcjonalnie: komputer z kartą graficzną, telefon | liczby z prawdziwego sprzętu |
| W6 | Opcjonalnie: towary do obejść (ryby w koszu, winogrona, sztabki, ruda, snopki) | dziś zastępcze skrzynie |
| W7 | ~~Usunięcie scalonej gałęzi w mediveal-village~~ — zrobione (1.12) | — |
| W8 | Zagrać misję 6 (Bastion) i ocenić trudność; przy okazji misję 5 | bot (`tools/siegeBot.ts`) przegrywa obie, więc bilansu nie rozstrzyga (RESULTS 1.12) |

Szukając modeli: **wystarczy postać w pozie T albo A** — szkielet daje `tools/blender/autorig.py`. Licencje: CC0 albo
CC BY z autorem, albo Mixamo; nic z gier i modów, żadnych cudzych postaci, nic „NC”.

## 3. Do zrobienia bez nowych zasobów

### 3.1 Z modeli, które już są (w zapasie, ASSETS.md)

1. ~~Obsługa dział~~ — zrobione: artylerzysta 1815 przy działach epok 2 i 3 (30.11 także przy falkonetach i kolubrynach).
2. ~~Armata epok 2–3~~ — zrobione 27.11: dwa działa na epokę (lekkie i ciężkie), epoka 3 z modelu działa 1815.
3. ~~Dragoni~~ — zrobione 27.11.
4. ~~Rycerze z joannity~~ — zrobione 27.11.

### 3.2 Epoki w rozgrywce

1. ~~Taktyka komputera z bronią palną~~ — zrobione 1.12: salwy szeregami, szyk z jazdą na skrzydłach, kontry epok.
2. ~~Armie komputera w epoce 2~~ — zrobione 1.12 (oszczędzanie na epokę, limit dział, targ i zakupy uzbrojenia).
3. Partia trzech komputerów na mapie Trzech panów do końca — 1.12: naprawione utykanie fal za własnym murem i wspólny szturm; w epoce 1 jedno miasto pada w 65.–115. min, ale pojedynek dwóch ostatnich (i cała epoka 2) stoi do 240 min. Decyzja 1.12: mocniejsze działa przeciw zamkom; do tego komputer werbuje działa oblężnicze, a oddziały znajdują drogę przez całą mapę. Pojedynek dwóch ostatnich i epoka 2 nadal stoją do 240 min (RESULTS 1.12).
4. ~~Epoki w trybie Obrona; wielkie budowle widoczne~~ — zrobione 1.12.

### 3.3 Obraz

1. ~~Cienie kontaktowe pod budynkami; gęstsza trawa z bliska~~ — zrobione 27.11.
2. ~~Dwa wyglądy chaty na poziom; poziomy szczegółów z daleka~~ — zrobione 1.12 (`*_far.glb`, od 160 m).
3. ~~Ulice: krawężnik, wydeptany środek, płynniejsze skosy~~ — zrobione 1.12.

### 3.4 Wydajność

1. ~~Przycisk Benchmark~~ — zrobione 1.12: menu pauzy „Test wydajności” i `?bench` ([ROUTINE.md R8](ROUTINE.md)); do pomiaru na telefonie (W5).
2. ~~Profil partii 3 × komputer na Trzech panach~~ — zmierzone 1.12: średnio 3,0–3,7 ms symulacji na krok (cel ≤ 4 ms).
3. ~~Pomiar wczytywania i pamięci z nowymi modelami epok~~ — zmierzone 1.12 (RESULTS).

### 3.5 Kampania

1. ~~Misja 2: palisada i namioty obozu~~ — zrobione 1.12 (także w misji 1).
2. ~~Kapitan całej armii~~ — zrobione 1.12: wódz z aurą morale i wstrząsem przy upadku.
3. ~~Misja 6 w epoce 2~~ — zrobione 1.12: *Bastion* ([CAMPAIGN.md](../blueprint/CAMPAIGN.md)); bilans botem jeszcze niezmierzony.

## 4. Proponowana kolejność

| Etap | Zakres |
|---|---|
| 1 | §3.2: taktyka z bronią palną, żelazo komputera, Trzech panów do końca, Obrona w epokach |
| 2 | §3.4 pkt 1: przycisk Benchmark |
| 3 | §3.3 pkt 2–3, §3.4 pkt 2–3, §3.5 |
| — | ~~budynki z brył kodu~~ — zrobione 30.11: karczma, kaplica, studnia, browar, targ, skład, tartak, leśnik, myśliwy, ludwisarnia z zestawu, z przodem epoki |

Zrobione 30.11: przodek i kłus zaprzęgu, łuk ostrzału dział, nowe działa z brązu, broń i tarcze z modeli, katedra z
zestawu, zamek inny na każdym z 5 poziomów, poziomy budynków coś dają, brama osobno, zasięgi po zaznaczeniu, flagi,
karty zamówień uzbrojenia, lancknechci zamiast halabardników, pełna aktualizacja dokumentów.

Zrobione 27.11 (szczegóły w `RESULTS.md`): przezbrajanie przez epoki, pojedynki i strojenie broni palnej, epoka na
start, pasek oddziałów, krój chorągwi, ulice gracza na później, ulice od skrzyżowania do skrzyżowania, modele
muszkieterów, piechoty liniowej, strzelców i huzarów, `autorig.py`, przeniesienie do własnego repozytorium.

Każdy etap kończy się tak jak dotąd: testy zielone (`npm test`), zrzuty przed i po, pomiar w `RESULTS.md`,
dokumentacja, wypchnięcie na `claude/rts-medieval-game-2lrgis` i `main`.
