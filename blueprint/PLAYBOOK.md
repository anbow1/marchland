# Marchland — playbook: techniki, assety i potok pracy

Ten dokument opisuje, **jak gra jest zrobiona**, tak dokładnie, żeby dało się to powtórzyć w innej grze:
skąd są modele i animacje, jak trafiają do gry, jak są rysowane, jak to mierzymy i jak gra trafia na
iPada i Windows. Każdy punkt wskazuje plik, w którym jest kod. Lista assetów z licencjami:
`ASSETS.md`. Formaty plików i spis modeli: `asset-pack/FORMATS.md`. Techniki wspólne z grami FPS
(trawa, pomiar klatek, warm-up shaderów) są szerzej opisane w `../../docs/graphics-playbook.md`.

## 1. Architektura

| Warstwa | Katalog | Zasada |
|---|---|---|
| Symulacja | `src/sim/` | Czysty TypeScript bez three.js: świat, ekonomia, ludzie, walka, komputer. Deterministyczna (ziarno `?seed=`), więc całe partie grają się w testach bez okna (`tests/`, `npm test`). |
| Pętla | `src/core/loop.ts` | Logika co 1/60 s, rysowanie z częstotliwością ekranu. Widok czyta ostatni stan bez interpolacji: z wysokości kamery RTS 16 ms nie widać. |
| Widok | `src/render/` | Tylko czyta świat i rysuje. Jeden instancjonowany mesh na rodzaj rzeczy (żołnierze danego rodzaju, drzewa w kwadracie mapy, budynek danego rodzaju i poziomu). |
| Aplikacja | `src/app/` | `game.ts` (jedna partia), `rtsCamera.ts` (zoom do całej mapy, obrót), `picking.ts`, `controls.ts`. |
| Interfejs | `src/ui/` | HTML nad płótnem: menu, HUD, minimapa, teksty PL/EN (`strings.ts`), zapis, tryb offline. |
| Liczby | `src/config.ts` | Wszystkie stałe gry (jednostki, budynki, czasy) w jednym miejscu; `blueprint/UNITS.md`, `BUILDINGS.md`, `ECONOMY.md` są z nich generowane (`npm run docs`). |

Przełączniki w adresie do pomiarów i zrzutów: `?autostart` (bez menu), `&q=ultra|high|low|minimal`, `&debug`
(`window.__debug`: `place()` kamera, `step(s)` przewinięcie symulacji, `game`), `&scene=town|battle`
(gotowe miasto albo bitwa), `&lang=pl|en`, `&sw` (tryb offline także na localhost).

## 2. Renderer, światło, obraz

- **Jedna ścieżka kodu**: `WebGPURenderer` z three.js r186, który sam przechodzi na WebGL2, gdy WebGPU
  brak (`stage.ts`). Materiały pisane w TSL (węzły), więc ten sam shader działa w obu backendach.
- **Łańcuch obrazu** (`stage.ts`): scena HDR do celu półzmiennoprzecinkowego z celem prędkości; na High
  TRAA i lekkie wyostrzenie, na Low FXAA; bloom z fizycznej jasności; tone mapping ACES i sRGB raz, na
  końcu.
- **Światło w jednostkach fizycznych** (`lighting.ts`): słońce, niebo, mgła i sonda otoczenia mnożone
  przez stałą pre-ekspozycję, więc bufory półprecyzji się nie przepełniają; ekspozycja stała dla presetu
  (kamera zawsze patrzy w dół na oświetlony teren). Późne popołudnie wczesnej jesieni: słońce 30° nad
  horyzontem, długie cienie.
- **Korekcja kolorów** (`stage.ts`, `grade`): przed krzywą tonów nasycenie 1.2 i kontrast 1.08 wokół
  średniej szarości, potem tonowanie dzielone jak w filmie: cień w stronę chłodnego nieba (0.97, 0.99,
  1.08), światło w stronę ciepłego słońca (1.03, 1.00, 0.95), obie barwy o luminancji 1 (zmienia się
  odcień, nie jasność), i winieta 8% w rogach. Silniejsze tony (1.05/0.89) zażółcały trawę w oliwkę: zostały słabe. Technika z mediveal-village (ich `stage.ts`) i z filmu
  „Pirate Ship Sunset” (ciepłe światła, chłodne cienie).
- **Kamera z bliska** (`rtsCamera.ts`, `worldView.ts`): zoom do 9 m (`CAMERA.minDistanceM`); poniżej 25 m
  (`closeFromM`) widok poziomuje się płynnie (smoothstep) do 0.36 rad, żeby oglądać ludzi i domy z boku,
  jak w mediveal-village (ich minimum 8 m). Oko nigdy nie schodzi niżej niż 2.5 m nad ziemią pod sobą i w
  pół drogi do celu ani nad kalenicą domu (11 m) czy zamku (24 m), łagodnie opadając 6 m za obrysem: bez
  tego kamera z bliska wchodziła w ściany. To samo przeniesione do mediveal-village (`obstacleTopAt`).
- **Stal żołnierzy** (`armyView.ts`): szorstkość metalu nie niższa niż 0.52; przy 0.35 z wypieku płyty
  odbijały niebo jak chrom, co z bliska wyglądało jak plastik.
- **Warm-up shaderów** (`warmup.ts`): za ekranem ładowania kilka klatek, po 10 odmian na raz (pasek ładowania idzie dalej,
  a przeglądarka nie zabija strony), w których jeden obiekt z każdej odmiany shadera jest wymuszony jako widoczny, żeby żaden potok nie kompilował się w trakcie gry (na
  telefonie to widoczne przycięcie). `compileAsync()` nie wystarcza: pomija ukryte obiekty i kompiluje dla
  zwykłego bufora, a nie dla przebiegu z post-processingiem.
- **Instancje statyczne** (`instancing.ts`): three r186 deklaruje bufor macierzy instancji pod nazwą
  mesha, więc każdy mesh budował własny shader. Mesh oznaczony `userData.staticInstances` dostaje bufor
  o jedną macierz większy niż limit i macierze idą atrybutem, a meshe z tym samym materiałem dzielą
  jeden shader.
- **Kwadraty mapy** (`chunks.ts`): drzewa, skały i krzaki jako jeden mesh na kwadrat mapy, nie jeden na
  całość, żeby renderer pomijał to, czego nie widać (także w przebiegu cieni).
- **Licznik klatek i regulator** (`perf.ts`): czas GPU na przebieg (timestampy, gdy są); regulator trzyma
  liczbę klatek, obniżając jakość obrazu, nigdy rozgrywki.
- **Co widać, to rysować** (`viewCull.ts`, `farGeometry.ts`): instancjonowana siatka jest dla three jednym obiektem, więc postacie
  spoza kadru odsiewamy sami, człowiek po człowieku (z zapasem 6 m na cienie), a dalekie rysuje uproszczona siatka na
  tych samych macierzach. `sendUsed` wysyła na GPU tylko użytą część bufora.
- **Uniformy sceny w `renderGroup`** (`lighting.ts`, `atmosphere.ts`): three nie odświeża uniformów obiektu, który się nie zmienił, więc
  mgła i chmury na takich siatkach stałyby w miejscu (szare lasy z wysoka).
- **Chmury** (`atmosphere.ts`): jedno pole szumu czytane przez niebo i przez światło słońca, więc cień na łące ma swoją chmurę na niebie.
- **Cieniowanie zakamarków** (`stage.ts`): GTAO na Wysokiej z WebGPU, przed TRAA; `FrameWatch` wyłącza je na wolnym sprzęcie.
- **Kurz i ziemia** (`groundEffects.ts`): stałe pule, trzy wywołania rysowania; ślad po kuli leży na stoku.
- **Utrata grafiki** (`recovery.ts`, `main.ts`): zachowaj grę, wczytaj stronę, graj dalej; powtarzające się utraty obniżają ustawienia.
- **Zgodność** (`webgpuCompat.ts`): niektóre Chromium odrzucają `swizzle: 'rgba'` w widokach tekstur;
  ponowienie bez niego zamiast utraty WebGPU.

## 3. Teren, powierzchnie, roślinność

- **Skany powierzchni** (`surfaces.ts`, `src/assets/photo/`): 18 zestawów PBR z Poly Haven (CC0), po
  1024 px (kolor, normalne, ORM), jako warstwy **trzech tekstur tablicowych**. Shader próbkuje 3 tekstury,
  ile by powierzchni nie było (na telefonach shader z ponad 16 teksturami się nie kompiluje). Wierzchołek
  niesie `aLayer` (warstwa, powtórzenia na metr) i odcień. Każda ściana, dach i grunt w grze to jedna z
  tych powierzchni. Pobieranie i skalowanie: `tools/fetch_textures.py`.
- **Kompresja KTX2** (`tools/encode_surfaces.mjs`, `public/surfaces/`, z mediveal-village): skany idą do gry
  jako KTX2 (Basis Universal) z gotowymi poziomami mip; kolor i ORM w ETC1S (ok. 250 KB, ~34 dB), normalne w
  UASTC (ok. 1,3 MB, ~34 dB; ETC1S wyginał je do 26 dB, a cały UASTC ważył 3,4 MB na powierzchnię).
  `KTX2Loader` transkoduje w workerze na format karty: BC7/BC1 na komputerze, ASTC/ETC2 na telefonie, RGBA
  gdy karta nie ma żadnego. Warstwy jednej mapy składane w `CompressedArrayTexture` (te same rozmiary mip
  w każdej warstwie, inaczej błąd z prośbą o ponowne kodowanie). Low pomija największy poziom (512 px).
  Na Androidzie przez WebGL2 ASTC wyłączone (sterowniki Mali dawały magentę, wg mediveal-village). JPG
  zostają w `src/assets/photo/` jako źródło, do gry już nie trafiają.
- **Teren** (`terrainView.ts`): jeden mesh z funkcji wysokości symulacji, sięgający poza pole gry (horyzont
  to ląd). Sześć powierzchni rozkładają dwie mapy: **mapa pokrycia** (las, wysoko i sucho, skała, brzegi
  jezior, rysowana raz) i **mapa robót** (`groundWorks.ts`: R ubita ziemia, G zaorane, B zboże, A bruk),
  przerysowywana, gdy ktoś zbuduje drogę albo pole. Droga jest więc drogą na każdym zboczu, bez geometrii,
  która by wisiała albo się zapadała. Każda powierzchnia jest próbkowana w skali rzeczywistej z bliska i
  dużo większej z daleka, a wolny szum tonuje jasność, więc nie widać siatki powtórzeń.
- **Trawa przy kamerze** (`grassField.ts`, `grassView.ts`): prawdziwe źdźbła (krzywe Béziera) w kaflach
  4 m w trzech pierścieniach wokół kamery, w kolejności R2 (Roberts 2018), więc każdy prefiks to równy
  podzbiór; źdźbła rosną z trójkątów siatki terenu. Gdzie rośnie, czyta się z tych samych map co grunt.
  Włącza się tylko nisko nad ziemią.
- **Las** (`forestView.ts`, `foliage.ts`): drzewa z listy symulacji (`sim/trees.ts`), więc las, który
  widać, to ten, który spowalnia jazdę i zatrzymuje strzały. Korony to karty z liśćmi malowanymi w kodzie
  (bez pobierania), z normalnymi wygiętymi od środka korony (miękka bryła w słońcu) i kolorem
  wierzchołków przyciemniającym wnętrze (tania okluzja). Ścięte drzewo zostawia pień i sadzonkę, która
  odrasta.
- **Łąka z daleka** (`meadowView.ts`): źdźbła przy kamerze są z wysokości stratega cieńsze niż piksel, więc otwarte pole było
  jedną zieloną płachtą. Na nim stoją kępy długiej trawy i kwiatów (metr–dwa szerokości): pięć kart malowanych w kodzie,
  odchylonych od środka, bo pionowe karty na krzyż widać z góry jako kreski. Rosną skupiskami według wolnego szumu (jeden kwiat
  na skupisko), jeden mesh na kwadrat mapy i jeden materiał; gęstość według ustawienia (co 2,3 / 3 / 4 m), zanikają progiem
  przezroczystości, a cały kwadrat za zasięgiem nie jest rysowany. Samotne drzewa na polach (`forestView.ts`, `buildLoneTrees`)
  są tylko dla oka: symulacja i drwale ich nie znają.
- **Drogi bez schodków** (`groundWorks.ts`, `soften`): drogi leżą na polach siatki 2 m, więc ukośna szła schodkami. Warstwa
  dróg jest rozmywana cztery razy (1-2-1) i wzmacniana 1,45 ×, tylko w prostokącie, w którym drogi leżą, i tylko gdy się
  zmienią; brzeg strzępi drobny szum (`crumb` w `terrainView.ts`), nie ten, który kształtuje skraj lasu.
- **Wycinka pod budowę** (`clearings.ts`): instancja drzewa czy krzaka pod budynkiem, drogą lub polem
  zmniejsza się do zera i wraca po rozbiórce.
- **Pola i winnice** (`cropsView.ts`, `vinesView.ts`): zboże rośnie zielone i złocieje, winorośl ma
  słupki, druty i grona, które ciemnieją. **Woda, wychodnie i głazy** (`landView.ts`), **horyzont**
  (`horizonView.ts`), **dym** z kominów pracujących budynków (`smokeView.ts`).

### 3.x Cienie kontaktowe i trawa z bliska (27.11, z mediveal-village)

- **Cienie kontaktowe** (`contactShadows.ts`): pod każdym budynkiem i zamkiem płaski kwadrat na ziemi z
  zaokrąglonym gradientem (ciemny w obrysie, 38%, zanikający 2,4 m dalej), jedna instancjonowana siatka,
  przestawiana tylko, gdy zmienią się budynki. Budynek siedzi w ziemi zamiast na niej, w słońcu i w cieniu.
- **Trawa z bliska**: najbliższy pierścień źdźbeł gęstszy (High 900 na płytkę 4 m zamiast 520), dalsze
  rzadsze (`RING_KEEP` 1 / 0,3 / 0,12 zamiast 1 / 0,45 / 0,2), źdźbła węższe (3,0 zamiast 3,6): z daleka koszt
  podobny; Low z bliska bez zmian, dalej taniej.

## 4. Postacie i animacja

### 4.1 Skąd są postacie i ruchy

- **Postacie**: modele ze szkieletem humanoidalnym z Sketchfab (CC BY 4.0: seria .Fuse Leonarda Carvalho,
  Medieval Knight, rycerz Thosta, ubrania ChamberSu1996, robotnica cattleya) i z Mixamo (Erika Archer,
  Paladin J Nordstrom). Postać może mieć szkielet Mixamo albo Unreala (`pelvis`, `thigh_l`…); nazwy kości
  są tłumaczone na nazwy Mixamo.
- **Ruchy**: Mixamo, pobierane jako FBX **Without Skin**, 30 kl./s, przy ruchu **In Place**. Do
  repozytorium trafiają tylko wypieczone macierze, nigdy surowe pliki Mixamo.
- **Zwierzęta i postacie z własną animacją** (kowal, konie MAXDESIGN-3D) idą osobną drogą (§4.3).

### 4.2 Przenoszenie ruchu na postać: `tools/blender/rigged.py`

Blender bez okna (`bl/bin/python -I rigged.py -- postać.gltf wyjście.json klipy.fbx…`). Kroki:

1. **Wczytanie i ustawienie**: glTF albo FBX. Szkielet „leżący” (eksport Unreala) jest stawiany obrotem z
   linii biodra → głowa na +Z, a potem obracany tak, żeby postać patrzyła tam, gdzie klipy (lewa strona
   z linii prawe → lewe biodro). Skala do zadanej wysokości (`--height`), niezależnie od jednostek pliku.
2. **Siatki**: pomijane są siatki związane daleko poza szkieletem (broda czy kok wyeksportowane z własnym
   wiązaniem), siatki związane tylko ze stawami broni (własny miecz i tarcza postaci) i części bez wag
   poza hełmem, kapeluszem i włosami, które jadą na głowie. Całość jest upraszczana do budżetu trójkątów
   (`--tris`, zwykle 1600 dla mieszczan i 3400 dla żołnierzy).
3. **Kolory z tekstury do wierzchołków**: średnia z tekseli rogów, z obrazu podpiętego do Base Color
   (także przez węzły Mix). Teksele półprzezroczyste (przerwy między pasmami włosów) są pomijane, a
   wierzchołek, który nie trafił w żadne pasmo, dostaje średni kolor nieprzezroczystych tekseli; bez tego
   wokół głów były jasne plamy. Metaliczność z mapy metallicRoughness, a bez niej z mapy odbić (specular).
4. **Barwy strony**: `--team <tekstura>` i `--team-share` zapisują w `surface.z` udział koloru strony;
   `--team-below` farbuje tylko ciemne teksele (ubranie, nie skórę na tej samej teksturze).
5. **Przeniesienie klipu, kość po kości**: każda kość postaci bierze obrót tej samej kości klipu od jej
   pozy spoczynkowej, po wcześniejszym obróceniu własnego kierunku spoczynkowego na kierunek klipu (poza A
   postaci nie przenosi się na ruch). Głowa kości leży tam, gdzie stawia ją obrócony rodzic; tylko biodra
   ruszają się same, w skali wysokości postaci i w miejscu (klip „nie w miejscu” zapisuje, ile metrów
   przeszedł: `travelM`).
6. **Broń z kodu**: miecz, halabarda, pika, łuk, kusza, siekiera, młot i tarcza trójkątna są bryłami
   skryptu na stawach broni klipów (`Sword_joint`, `Shield_joint`) albo na dłoni. Narzędzie poza swoimi
   klipami (`--tool-clips`) ma kość ściśniętą do zera. W klipach karabinowych (`--two-hand-clips`, np.
   Bayonet Stab) drzewce leży na linii od prawej do lewej dłoni, bo staw miecza nie leży tam wzdłuż broni.
7. **Jeździec** (`--seated`): bez klipów, jedna poza w siodle (uda 45° do przodu i 20° na boki, łydki w
   strzemionach, prawa ręka do kopii, lewa do wodzy), zapisana jako ciało z częściami (`limbs`, `pivots`);
   `--gain` rozjaśnia ciemną stal.

### 4.2a Szkielet dla modelu bez szkieletu: `tools/blender/autorig.py`

Postać stojąca w pozie T albo A (Z w górę, przodem do −Y) dostaje szkielet z nazwami Mixamo, a potem idzie
przez `rigged.py` jak każda inna. Stawy z proporcji samego modelu: nogi z przekrojów poniżej bioder (mediana
każdej strony, żeby pochwa czy kolba między nogami jej nie ciągnęła): biodro, kolano, kostka, czubek buta;
kręgosłup na środkowej linii (mediana klatki, w pobliżu środka obrysu) na zwykłych udziałach wysokości; ręka
od stawu barku do najdalszego punktu dłoni, łokieć i nadgarstek na zwykłych udziałach tej linii, przesunięte
na środek rękawa. Wagi: każdy wierzchołek do dwóch najbliższych kości (odwrotność czwartej potęgi odległości
od odcinka kości), nigdy do kończyn drugiej strony, nogi tylko poniżej bioder, ręce tylko poza linią barków.
Postać stojąca na baczność (ręce wzdłuż ciała): dłoń to środek przekroju ręki przy udzie, staw barku węższy.
Oba stawy bioder na jednej głębokości (wysunięta noga obracała postać o 20°, bo `rigged.py` czyta kierunek z linii
bioder). Na kamerę strategii wystarcza; na zbliżenia trzeba by wag malowanych. `--preview` rysuje stawy na
modelu. Modele: muszkieterowie, jeździec kirasjerów (27.11).

### 4.2b Prawdziwa broń w gotowych postaciach: `tools/weapons.py`

Broń i tarcze z `rigged.py` to prostopadłościany przypięte wyłącznie do kości `Sword_joint` albo `Shield_joint`.
Dzięki temu można je podmienić w gotowym pliku postaci, bez źródeł i bez ponownego wypiekania. `weapons.py`
działa tak:
- znajduje te wierzchołki i bierze ich obrys;
- broń drzewcową ustawia ostrzem do strony, gdzie były wierzchołki metalowe;
- tarczę ustawia licem tam, gdzie była barwa strony, a szpicem tam, gdzie zarys się zwężał;
- wstawia model z `prop.py` w tej samej wielkości, z tą samą kością.

Grubość drzewca jest skalowana osobno (najwyżej 7 cm), bo modele mają proporcje 1:25, a prawdziwa pika 1:100.
`canon` zapisuje sam model w układzie broni dla figur budowanych w kodzie: jeźdźcy dostają go przez `setKitWeapons`.

### 4.3 Własna animacja modelu: `tools/blender/baked.py` i `horsefall.py`

- `baked.py` wypieka model z jego własną animacją, bez przenoszenia: kości o małej wadze są składane do
  przodka (`--bones`), jedno nagranie tnie się na klipy (`--clips idle:351:413,walk:74:107,…`), `--centre`
  ustawia zwierzę środkiem nad punktem jednostki, `--saddle` zapisuje kość i punkt siodła, a `travelM` jest
  mierzone z poślizgu kopyt stojących na ziemi. Położenie szkieletu czyta się w każdej klatce (niektóre
  nagrania animują obiekt nadrzędny szkieletu).
- `horsefall.py` przenosi upadek z innego konia (inny szkielet, kości bez nazw, macierze niezgodne z
  siatką) na konia gry: obroty z położeń stawów (zad i kłąb z linii bioder lub łopatek i kręgosłupa,
  nogi, szyja i ogon z kierunku odcinków), nałożone od bioder w dół na szkielet konia gry, każda klatka
  postawiona na ziemi. Dwie odrzucone próby i ich powody są w `RESULTS.md` (17.11).

### 4.4 Rysowanie setek postaci: skinning na GPU (`armyView.ts`)

- **Jeden `InstancedMesh` na rodzaj żołnierza**, obie strony razem. Procesor pisze na żołnierza kilka
  liczb: miejsce i kierunek (`aPlace`), krok, cios i upadek (`aAnim`), stronę (`aSide`) i **numer klatki**
  (`aFrame`).
- **Klatki w teksturze** (`boneTexture`): `DataTexture` RGBA float, 3 teksele na kość (trzy wiersze macierzy
  3×4), jeden wiersz tekstury na klatkę wszystkich klipów. Shader (`skinnedMaterial`, TSL) czyta
  `textureLoad` cztery kości wierzchołka w klatce instancji i składa pozycję i normalną, potem obraca i
  przesuwa instancję. Każdy żołnierz ma więc własną klatkę przy jednym wywołaniu rysowania na rodzaj.
- **Najwyżej 8 buforów wierzchołków** (limit WebGPU): atrybuty są przeplatane w dwa bufory
  (`interleave`): pozycja, normalna, kolor, powierzchnia oraz kości, wagi i części, plus bufory instancji.
- **Wybór klatki** (`skinnedFrame`): upadek (klip śmierci, każdy żołnierz inny), cios trwający dokładnie
  między dwoma ciosami (długi przyspieszony), drgnięcie po trafieniu, marsz albo bieg zgrany z przebytą
  drogą (`travelM`, bez ślizgania), garda z tarczą, postawa z bronią wycelowaną we wroga, spoczynek z
  przesuniętą fazą (szereg nie oddycha jednocześnie). **Klatka zasięgu** pikinierów i lancknechtów (szyk z
  opuszczonymi pikami) jest wybierana przy wczytaniu: ta, w której grot jest najdalej z przodu i nie wyżej
  niż pierś.
- **Koń i jeździec**: koń gra swoje klipy (galop powyżej 1,8 m/s, chód, postój, skubanie trawy co trzeciego
  w spoczynku, upadek). Jeździec to dodatkowa „kość” (`withRider`): macierz kości siodła z jeźdźcem
  pochylonym i kołyszącym się wokół bioder w takt chodu albo galopu, bez klipu jazdy. **Kropierz** jest
  wycięty z trójkątów skóry konia (`caparison`), lekko odsunięty wzdłuż normalnych i na tych samych
  kościach, więc leży na koniu i się z nim rusza. **Wapenrok** jeźdźca jest tak samo wycięty z trójkątów
  jego tułowia (`cavalryGeometryOnModels`).
- **Obsługa dział** to mieszczanie ze szkieletem przy dziale (`loadCrew`, `writeCrews`), a przy działach epoki 3
  artylerzyści (`CREW_FILES`).
- **Zaprzęg działa** (`useTeam`, `writeTeams`): ten sam `warhorse.json` bez jeźdźca, jedna dodatkowa siatka
  instancjonowana dla koni wszystkich dział (do 240 koni, jedno wywołanie rysowania). Konie są rysowane tylko
  przy dziale zaprzęgniętym albo w trakcie zaprzęgania. Stoją parami przed lawetą (`TEAM_LIMBER_M`,
  `TEAM_PAIR_M`), chód zgrany z drogą działa. Zaprzęgnięte działo ma model obrócony o 180°: jedzie lawetą
  naprzód. Wspólny kod siatki ze szkieletem to `skinnedInstances` (obsługa i konie).
- **Brak modelu = bryły z kodu** (`soldierGeometry.ts`): każda jednostka ma wersję z prostopadłościanów,
  która rysuje się, dopóki model się nie wczyta albo gdy go nie ma.

### 4.5 Mieszkańcy (`peopleView.ts`, `workersView.ts`)

Mieszkańców obu stron rysuje kilka ciał (czterech mężczyzn, trzy kobiety) z tymi samymi klipami pracy;
klatki wszystkich ciał leżą w jednej teksturze kości (każde ciało ma swój offset `base`), a materiał jest
wspólny. Co trzecia osoba to kobieta. Klip wynika z tego, co robi: niesie skrzynię, kopie, łowi, rąbie,
kuje, żnie, stoi albo idzie. Niesiony towar to osobna instancja, barwiona rodzajem towaru. Kowal przy
hucie, kuźni i płatnerzu to model z własną animacją pracy (`workersView.ts`), każdy w swojej fazie.

**Taczka** (`pushedBarrow` w `peopleView.ts`): model z Sketchfabu stoi w pozie spoczynkowej, na nóżkach.
Przy wczytaniu wierzchołki i normalne są obracane wokół osi koła, aż końce rączek trafią w dłonie tragarza
(0,85 m nad ziemią, 0,4 m przed nim), a koło zostaje na ziemi. Ten sam obrót wyznacza dno skrzyni, na którym
leży ładunek. Niesiony towar jest zbudowany na wysokości dłoni, więc w taczce opuszcza się go o różnicę
wysokości.

### 4.6 Ruch wojska: kolumna, przeprawy, kolejka (`movement.ts`, `nav.ts`)

- **Oddział to kotwica i miejsca w szyku.** Kotwica (czoło) idzie do celu, a każdy żołnierz do swojego
  miejsca. Gdy woda, skała albo mur leżą na drodze, `findRoute` (A* po komórkach 2 m) wyznacza punkty trasy,
  a oddział idzie po nich w kolumnie trzech.
- **Trasa środkiem przejścia.** Dla oddziałów komórka 1–2 komórki od wody, skały albo cudzego muru kosztuje
  więcej (`EDGE_COST`). Dzięki temu trasa przez bród albo bramę biegnie środkiem, a nie krawędzią.
- **Kolumna jak wąż.** Kotwica zostawia ślad (punkt co 2 m), a w kolumnie szereg *k* stoi na śladzie
  *k · odstęp szeregów* za czołem (`snakePlace` w `regiment.ts`). Ogon idzie więc tam, gdzie szło czoło,
  i nie zatacza łuku przez rzekę przy skręcie. Kolumna rozwija się w szyk, dopiero gdy przejdzie jej ostatni
  szereg (`columnLeftM`).
- **Pas, nie linia.** Czy droga jest wolna, sprawdza się w pasie o szerokości frontu (`wideBlocked`). Linia
  szersza niż brama przechodzi więc w kolumnie, zamiast utknąć skrzydłami na murze.
- **Kolejka na przeprawach.** Brody, grobla i bramy to przeprawy (bramy zebrane z komórek muru). Oddział
  w odległości 12 m od przeprawy, którego trasa w nią wchodzi, czeka, jeśli przez przeprawę idzie inny
  oddział jego strony albo inny jest bliżej wejścia. Reguła nie ma stanu: liczy się co krok z położeń, więc
  jest deterministyczna i nie trzeba jej zapisywać. `tests/crossing.test.ts` puszcza po 4 oddziały przez
  bród i przez bramę.
- **Przodek działa** (`stepLimber` w `movement.ts`): dwa pola stanu na oddział (`limbered`, `limberLeftS`).
  Działo, które chce ruszyć, stoi `limberS` sekund (zaprzęga), a po dojściu tyle samo odprzęga. Gdy w trakcie
  zmieni zamiar, wraca do stanu sprzed czynności bez czekania. Strzał (`stepArchers`) tylko po odprzęgnięciu i
  w pasie ±15° od kierunku. Kierunek celu (`aimRad`) ustala ostrzał, a `stepAnchor` obraca działo na postoju z
  szybkością `aimTurnRadS`. Odprzęgnięte działo nie rusza się o mniej niż 2 m ani do celu, który ma w zasięgu,
  więc nie zaprzęga się bez potrzeby. Koszt: kilka porównań na działo w kroku.
- **Front przeciągnięciem** (`dragFacing` w `commands.ts`): przeciągnięcie wyznacza front, a oddział patrzy
  zawsze w lewo od kierunku przeciągnięcia. Jedna reguła daje płynny obrót przez 360°. Wcześniejsza reguła
  „od środka oddziałów” przeskakiwała o 180°. Na dotyku to samo robi przytrzymany palec (350 ms), potem
  przeciągnięty. Ponowne stuknięcie zaznaczonego oddziału albo × na jego karcie odznacza go.

### 4.7 Kampania, miasto, dźwięk (`campaign.ts`, `fortress.ts`, `errands.ts`, `sound.ts`)

- **Scenariusz nad zwykłą grą.** Misja to funkcja `setupCampaign`, która na świeżym świecie stawia gotowe
  miasto (planista miasta i od razu ukończone budowy), wojsko gracza z poprzedniej misji i siły wroga, oraz
  `stepCampaign` (raz na sekundę), które prowadzi wroga i sprawdza wygraną. Wróg nie ma gracza-komputera, tylko
  proste zachowania złożone z tych samych poleceń co gracz: *bij w promieniu i wracaj na miejsce*
  (`holdGround`), *idź na zamek* (`fight` z `razeKeep`), *wypad na działa i powrót*. Stan misji jest zwykłym
  obiektem w zapisie gry (nowe pola opcjonalne, więc stare zapisy się wczytują).
- **Osada jak punkt.** Odbicie osady w misji 3 to ta sama mechanika co zajmowanie punktów (20 s na miejscu,
  bez wroga w 30 m), z wsią w środku mapy jako punktem.
- **Ruina** to budynek w stanie `ruin`: nie produkuje, nie mieści ludzi, nie dostaje robotników ani
  budowniczych (`isBuilt` zwraca fałsz, liczenie placów budowy ją pomija). „Odbuduj” robi z niej zwykły plac
  budowy z połową ceny i materiału. W widoku ten sam model ucięty maską na 38% wysokości, w materiale
  przyciemnionym jak sadza.
- **Twierdza z murów gry.** Model zamku ma mury, których nie dałoby się burzyć, więc z modelu zostaje tylko
  donżon: przy wczytaniu (`cutOut`) zostają trójkąty, których środek leży nad jego obrysem. Mury, bramy i wieże
  stawia scenariusz zwykłymi wywołaniami (`wallCellsFor`, `layWall`, `gateCells`, `layGate`, plac wieży bez
  sprawdzania zasięgu) w ramie twierdzy (`fortressFrame`: oś do obozu gracza i oś w poprzek). Dzięki temu
  wyłomy, gruz i bramy działają jak wszędzie. Pod twierdzę jest osobny układ mapy (płaskowyż, bez jeziora,
  złóż i lasu); pod misje 3–4 układ *Dolina* (grzbiety gór z „kopców” rozstawionych wzdłuż osi).
- **Strojenie botem.** Trudność misji mierzy test, w którym armię gracza prowadzi prosty skrypt (np. moździerze
  w mur, armaty w bramę, piechota rozbija wypad i odsiecz przed murami, potem szturm tylko tam, gdzie da się
  dojść). Bot musi grać rozsądnie: pierwsza wersja goniła wypad pod wieże i przegrywała przez własny błąd, nie
  przez bilans.
- **Stanowiska przy zamku.** Wszyscy tragarze oddawali towar w jednym punkcie przed drzwiami zamku i stali
  w kolejce. Zamek ma 10 stanowisk dookoła; tragarz bierze to od strony drugiego końca swojej drogi, sąsiedzi
  (numer w kolejności przyjścia na świat) sąsiednie; bezczynni czekają rozproszeni po placu („złoty kąt”).
  Pomiar: czekających 2,0 → 0,4. Obwodnica i sieć dróg wypadły gorzej (wspólne drogi = taczki jedna za drugą).
- **Miasto w szachownicę** (`streets.ts`, z mediveal-village, gdzie miasto ma ulicę główną i poprzeczne, a
  każdy budynek drzwiami do ulicy): działki siatki 16 m w kwartałach 2×2 (`STREETS.blockSquares`), linie ulic w
  połowie między działkami (±1.5, ±3.5… działki od zamku), plac zamku to kwartał 3×3. `streetBeside(i)` daje
  ulicę przy działce, `streetYaw` obraca drzwi na nią; `cmdBuildStreet` kładzie ulicę dwoma pasami
  (4 m, w szczelinie 5 m między budynkami). Trasa ulicy — niżej, „Sieć ulic”. Gracz (z siatką), komputer i gotowe miasta misji. W przeciwieństwie
  do obwodnicy z sieci „do najbliższej drogi” ulice są szerokie na dwa pasy, a do zamku dochodzą cztery wejścia
  (środki boków placu), więc taczki się rozkładają. Pomiar (20 min, taczki, miasto komputera, 3 ziarna):
  czekających 0,94 → 0,50, przy zamku 1,6 → 1,3, produkcja 2872 → 2893; gotowe miasto misji 1: 2,4 → 1,6 i
  4,0 → 2,5; misji 2: 1,5 → 1,0 i 3,3 → 2,2, produkcja −3% / +4%.
- **Sieć ulic: od skrzyżowania do skrzyżowania** (`streetNet.ts`). Pierwsza wersja kładła każdemu budynkowi
  własną drogę w kształcie L od drzwi do zamku i tylko z kamieniem „na zbyciu”: z góry widać było urwane
  kawałki w środku kwartałów, schodki i luki. Teraz ulice to graf: węzły to skrzyżowania linii szachownicy
  (plus środki boków placu zamkowego), krawędzie to całe boki kwartałów. Budynek dostaje: próg → **cały odcinek**,
  na który patrzą drzwi (od skrzyżowania do skrzyżowania) → Dijkstra przez graf do zamku, gdzie odcinek
  położony kosztuje 0,08 za komórkę, a nowy 1 + 0,08 (budynek, woda, skała = brak krawędzi). Ulice same się
  przedłużają i łączą w długie proste linie. Komputer kładzie co sekundę ulicę pierwszego budynku bez ulicy
  (tani test `streetLaid`: próg i odcinek), czekając na kamień, zamiast przeskakiwać dalej — sieć rośnie
  od środka bez dziur. Planista nie stawia budynków spoza siatki (poza drwalem, rybakiem, kamieniołomem,
  kopalnią) na liniach ulic w trzech pierwszych kwartałach (`onPlannedStreet`). **Polne drogi**
  (`ROAD_TRACK` w `nav.road`, obok `ROAD_PAVED`): prosto od drzwi budynku spoza siatki do najbliższej
  komórki ulicy (do 60 m, jedna z 24 najbliższych, do której prosta nie przecina budynku, wody ani skały);
  darmowe, 1,2× szybciej, na ziemi tylko wydeptanie bez bruku i węższe. Ulica brukuje polną drogę, polna nie
  wchodzi na ulicę. Budynek postawiony na polnej drodze ucina ją: `pruneTracks` (co 15 s, gdy zmieniły się
  drogi) zalewa sieć od bruku i zdejmuje odcięte kawałki, a budynek dostaje nową drogę. Koszt: ok. 3%
  czasu symulacji (profil 45 min). Test: po 30 min ≥ 95% komórek dróg miasta komputera połączonych z zamkiem.
- **Dźwięk.** Nagrania CC0 (Kenney) dla walki, strzał, budowy i kliknięć, każde odtworzenie losuje nagranie
  z kilku i lekko zmienia wysokość. Czego nie ma w nagraniach (róg, fanfara, huk działa pod nagranym
  trzaskiem), robi WebAudio: róg to dwa piłowe głosy rozstrojone o kilka centów, filtr dolnoprzepustowy
  otwierający się z narastaniem tonu, wejście lekko poniżej dźwięku, późne vibrato i pogłos z wygenerowanej
  odpowiedzi impulsowej (zanikający szum). Każdy dźwięk jest cichszy z odległością i spóźniony o czas
  dojścia dźwięku (343 m/s).

- **Trzy strony** (`layout.ts` `SIDE_COUNT`, `terrain.ts` `turnX`/`frameX`, `ai.ts` `pickFoe`): układ każdej
  strony to układ gracza obrócony wokół środka; przy dwóch stronach obrót o pół koła to zmiana znaku
  (stałe COS = [1, −1], SIN = [0, 0]), więc stare mapy liczą się co do bitu tak samo. Przy dodawaniu strony
  szukać: tablic `[a, b]` na strony (liczniki zerowane co krok!), pętli `for side of [0, 1]`, mieszania dwóch
  kolorów w shaderze i `enemyOf` (zostało tylko dla kampanii i trybu obrony).

- **Epoki** (`config.ts` `ERAS`, `KEEP_LEVELS` 4–5, `MEDIEVAL_MAX_LEVEL`, `economy.ts` `eraOf`/`greatFactor`):
  dotychczasowa gra to epoka 1, nowe epoki dobudowane jako zamek 4 i 5, budynki 4 i 5 (tylko przy zamku tej
  epoki), koszary 4 i 5 (nowe jednostki na końcu rotacji komputera, więc średniowieczna kolejność werbunku się
  nie zmienia), `BUILDINGS[kind].keepLevel` i `unique` (budynki epok i wielkie budowle). Broń palna to zwykły
  pocisk z `firearm` (`look` 4: mała kula, zdarzenie `musketShot`: trzask i dwa kłęby dymu); tarcza zatrzymuje
  kulę tylko w części, której kula nie przebija. **Wygląd epoki bez nowych modeli**: `surfaceModel(..., era)`
  podmienia nazwy powierzchni w materiałach modelu poziomu 3 (`ERA_LOOK`: strzecha → dachówka, tynk bielony;
  potem kamień i szary łupek), robione leniwie przy pierwszym budynku poziomu 4/5 (`townView.modelOf`).

## 5. Budynki

- **Zestaw skryptów Blendera** (`tools/blender/kit.py`, `parts.py`, `buildings.py`, `build.py`): ściany
  szachulcowe, podmurówki, dachy z grubością i okapem, okna z okiennicami, kominy i drobiazgi przy ścianach
  składane w budynki gry po 3 poziomy (1–9 tys. trójkątów). `build.py` buduje wszystkie do
  `public/buildings/` z `index.json`; podgląd w `gallery.html`. Każdy budynek ma znak rozpoznawczy widoczny
  z kamery strategicznej (lista w `BLENDER.md`).
- **Materiały nazywają powierzchnię gry** (`plaster`, `beam#d8cfc6`), a nie tekstury: `surfaceModel.ts`
  zamienia nazwę na warstwę i odcień, więc jeden materiał rysuje wszystkie budynki tymi samymi skanami co
  teren. `team` to kolor właściciela, `sails`, `leaf_l` i `leaf_r` to części ruchome, puste obiekty
  `smoke_…` to miejsca dymu.
- **Modele z zewnątrz** (zamek z Buckstone Castle, mur, brama i wieża z Tower and Castle Walls, kuźnia):
  `keep.py`, `walls.py`, `convert.py` zdejmują tekstury, przypisują powierzchnie gry po nazwach
  materiałów, upraszczają i skalują.
- **Duże modele z zewnątrz** (`convert.py`, katedra gotycka: 530 tys. trójkątów). Samo `Decimate` (zwijanie
  krawędzi) zawodzi na takich modelach na trzy sposoby; każdy ma swój klucz w `MODELS`:
  - zatrzymuje się na krawędziach wspólnych dla więcej niż dwóch ścian (tam, gdzie po scaleniu wierzchołków
    stykają się kawałki). Konwerter je rozcina i upraszcza w kolejnych przejściach, biorąc wynik z
    `new_from_object`, bo `modifier_apply` po pierwszym przejściu nic nie zmieniał;
  - najpierw zjada duże płaskie ściany z dwóch trójkątów, a zostawia tysiące trójkątów sterczyn.
    `protect_m2` trzyma wierzchołki ścian większych niż podana powierzchnia (grupa wierzchołków);
  - liczy też wnętrze (filary, sklepienia), którego kamera nie widzi. `cull_hidden` wyrzuca ściany, do których
    nie dociera żaden z 25 promieni z zewnątrz (BVH), a ściany widoczne tylko od tyłu odwraca: źródło rysowało
    obie strony, gra tylko przednią;
  - do tego `flat` (płaskie cieniowanie: wygładzone normalne na poszarpanych trójkątach ciemnieją i robią
    smugi), `stretch_z` (budowla dłuższa niż działka, wciśnięta w nią, byłaby niższa od domów) i `one_file`
    (jeden plik dla wszystkich poziomów; `townView` wczytuje każdy plik raz).
  Efekt: 41 700 trójkątów, 3,3 MB, bryła pełna. Usuwanie „małych wysp” nie działa: w tym modelu ściany też są
  z małych kawałków. Mimo to właściciel model odrzucił: po takim uproszczeniu ściany są nieciągłymi skorupami w
  jednym kolorze i nie pasują do budynków z zestawu. **Wniosek: wielkie, bogate modele z zewnątrz nie nadają się
  na budynki miasta; lepiej złożyć budowlę z części zestawu** (`buildings.py`, katedra: ok. 4 tys. trójkątów).
- **Etapy budowy** (`townView.ts`): fundament, potem ściany rosną warstwami w rusztowaniu, dach na końcu.
  To ten sam model ucięty na wysokości postępu: materiał ma `maskNode` z uniformem na obiekt
  (`onObjectUpdate`, `userData.cutY`), więc jeden materiał tnie każdy plac inaczej; cienie są ucinane tak
  samo.
- **Mur** (`wallView.ts`): odcinek z modelu powtarzany co 2 m wzdłuż narysowanej linii; brama otwiera
  skrzydła, gdy podchodzą swoi. Linia pod dowolnym kątem to schodki komórek, które znają swój kierunek tylko
  z dokładnością do 45°. Kierunek odcinka bierze się więc z osi głównej komórek tej samej linii w promieniu
  3 komórek: odcinek stoi na tej osi i ma długość od komórki do komórki, z naddatkiem 6%.

## 6. Assety: skąd i na jakich zasadach

Pełna lista z autorami i licencjami jest w `ASSETS.md`, a podpisy w `public/*/CREDITS.md` i
`src/assets/photo/LICENSE.md`. Zasady, których się trzymamy:

1. Tylko **CC0**, **CC BY** albo **Mixamo**. Licencję sprawdzamy w pliku `license.txt` z pobrania.
2. **Nie bierzemy** modeli wyciągniętych z gier ani modów, ani cudzych postaci wrzuconych ponownie pod
   inną licencją (np. Paladin z Mixamo udostępniony jako „CC BY”). Odrzucone są wpisane w `ASSETS.md` z
   powodem.
3. Pobrane pliki są **niezaufane**: każdy w osobnym katalogu, skrypty Pythona z `-I`, `.blend` otwierane
   bez skryptów, nic nie jest uruchamiane z ich katalogu.
4. W repozytorium leżą tylko pliki przerobione dla gry (JSON, GLB bez tekstur), nigdy surowe pliki Mixamo.
5. Każdy nowy plik ma podpis w `CREDITS.md` swojego katalogu i wiersz w `ASSETS.md` w tej samej zmianie.

**Paczka assetów** do nowej gry: `node tools/pack-assets.mjs` → `asset-pack-out/marchland-assets.zip`
(modele, tekstury, loader three.js, strona z przykładem, skrypty Blendera, ten dokument, podpisy). Opis:
`asset-pack/README.md`, formaty: `asset-pack/FORMATS.md`.

## 7. Pomiary i sprawdzanie

- **Testy** (`npm test`, vitest): ekonomia, walka, łucznictwo, kamera, całe partie bez gracza. Każda zmiana
  przechodzi testy przed wypchnięciem.
- **Pomiar wczytania** (`tools/measure/load.mjs --game generic --url … --extra "&scene=battle"`):
  liczba potoków i modułów shaderów, błędy WebGPU, pamięć tekstur, czas do gotowości. Każda zmiana grafiki
  ma pomiar na WebGPU (0 błędów) i liczbę potoków w `RESULTS.md`.
- **Zrzuty**: Playwright z Chromium na SwiftShader (`--use-angle=swiftshader`), strona z `?autostart&debug`,
  scena ustawiona przez `__debug` (zatrzymana pętla, żołnierze ustawieni w szereg, kamera z `place()`).
  Do zbliżeń `place({ distance: 9 })` (najbliżej, jak gracz może) albo `camera.goal.tiltRad` dla
  płaskiego ujęcia.
- **Podgląd modeli w Blenderze bez okna**: renderer Cycles na CPU (Workbench potrzebuje EGL), z
  `clip_end` dopasowanym do skali pliku (modele w centymetrach znikały za płaszczyzną odcięcia).
- **Benchmark**: menu pauzy → Test wydajności, albo `?autostart&scene=battle&q=high|low&bench` (tabela w konsoli,
  w `window.__bench` i na ekranie): sześć widoków po 5 s (po sekundzie na ustalenie), regulator jakości wyłączony,
  gra biegnie; CPU = kroki symulacji tej klatki + render + interfejs. Na telefonie: zdjęcie tabeli albo „Kopiuj”.
- **Partie bez ekranu**: `npx vite-node tools/timeline.ts [minuty] [ziarno]` (stan miasta komputera co minutę);
  `MARCHLAND_MAP=triangle npx vite-node tools/ageGame.ts [epoka] [minuty] [ziarno]` — same komputery (także
  miasto gracza), co 5 minut ludzie, oddziały wg epok, muszkiety, proch, zbroje, żelazo, złoto; po upadku miasta
  gracza gra toczy się do ostatniego miasta. Tak znaleźliśmy, czemu armie w epoce 2 były małe (RESULTS 1.12).
- **Dziennik**: każda zmiana ma wpis w `RESULTS.md`: co, dlaczego, liczby, co odrzucone.

## 8. Wydanie: przeglądarka, iPad, Windows, offline

- **Budowa** (`npm run build`): Vite, wynik w `dist/` (ok. 56 MB, 161 plików).
- **Tryb offline** (`src/ui/offline.ts`, `tools/pwa/`): wtyczka Vite po budowie zapisuje `dist/sw.js` z listą
  wszystkich plików i skrótem każdego. Service worker przy pierwszej wizycie zapisuje grę na urządzeniu.
  Nowa wersja instaluje się do własnej pamięci: niezmienione pliki kopiuje ze starej, pobiera tylko
  zmienione, i przejmuje grę przy następnym uruchomieniu albo od razu z paska „Uruchom teraz”. Pliki
  dopasowuje bez nagłówka `Vary` (moduł JS prosi z nagłówkiem Origin, którego zapisana kopia nie ma).
  Manifest, ikony i znaczniki Apple dają pełny ekran z ekranu początkowego iPada.
- **GitHub Pages** (`.github/workflows/web.yml`): każdy push do `main` buduje grę i wypycha ją
  jednym commitem na gałąź `gh-pages` (artefakty Actions na koncie są pełne, a gałąź z nich nie korzysta).
  Adres: https://anbow1.github.io/marchland/.
- **Windows**: najprościej Edge albo Chrome → „Zainstaluj aplikację” na stronie gry (ikona, offline,
  aktualizacje). `desktop/` to okno Electron z całą grą w środku (`Marchland.exe`, przenośny, ok. 150 MB, bez
  podpisu); proces `.github/workflows/desktop.yml` buduje go na Linuksie bez Wine, a do
  publikacji w wydaniu potrzebuje zgody na zapis dla Actions w ustawieniach repozytorium.
  Okno podaje pliki z exe **pod adresem strony gry** (`desktop/bundle.cjs`, `protocol.handle`), więc zapisy, service worker i
  aktualizacje są te same co w przeglądarce. Najpierw pyta sieć o jej `sw.js`: plik o tym samym skrócie bierze z exe, inny
  pobiera, dwóch wersji nigdy nie miesza. Bez sieci podaje swoją wersję, ale nie w miejsce nowszej, już zapisanej na dysku.

## 9. Pułapki, na które już wpadliśmy

| Objaw | Przyczyna | Rozwiązanie |
|---|---|---|
| Koń biały | Tekstura podpięta przez węzeł Mix, nie wprost do Base Color | Szukanie obrazu w górę drzewa węzłów (`colour_image`) |
| Jasne plamy wokół głów, białe pasma grzywy | Kolor uśredniany także z przezroczystych tekseli kart włosów | Pomijanie tekseli z alfą < 0,5; wierzchołek bez trafienia dostaje średnią nieprzezroczystych |
| Postać z Unreala ma 14 m i leży | Szkielet położony pod obiektem nadrzędnym (Y w górę) | Obrót z linii biodra → głowa; uważać, żeby nie obrócić dwa razy |
| Postaci znikają włosy albo broda | Siatka wyeksportowana z wiązaniem daleko od ciała | Pomijanie tylko siatek związanych dalej niż pół zasięgu szkieletu |
| Własny miecz Paladina w biodrze | W FBX z Mixamo nazwy siatek są pomieszane; miecz był związany ze stawem broni | Pomijanie siatek związanych tylko ze stawami `*_joint`, niezależnie od nazwy |
| Tarcza do góry nogami | Kierunek szpica i kolejność wierzchołków | `HEATER_POINT = 1`, kolejność trójkątów sprawdzana z normalną |
| Jeździec czarny jak sylwetka | Ciemna stal tekstury, mała metaliczność | `--gain 2.5`, metaliczność z mapy odbić |
| Upadek drugiego konia „w górę” | Obiekt nadrzędny szkieletu odbity i w innej skali niż siatka | Obroty ze stawów zamiast macierzy kości (`horsefall.py`) |
| Pika pionowo w klipie karabinowym | Staw miecza nie leży wzdłuż broni | `--two-hand-clips`: drzewce na linii dłoni |
| Wspólny materiał nie zmniejsza liczby potoków | three.js kompiluje osobno dla każdej geometrii ciała | Liczyć potoki pomiarem; każde nowe ciało to ok. 2 potoki |
| Gra offline nie startuje (JS i CSS) | `cache.match` respektuje `Vary` | `ignoreVary: true` |
| Wdrożenie Pages pada | Pełny limit artefaktów Actions na koncie | Wypychanie na gałąź `gh-pages` |
| `.exe` nie trafia do wydania | Token Actions bez zgody na tworzenie wydań (HTTP 403) | Zgoda w ustawieniach repozytorium albo instalacja z przeglądarki |
| Żołnierze w głębokiej wodzie na brodzie pod kątem | Trasa krawędzią brodu; sztywna kolumna przy skręcie zatacza łuk ogonem | Koszt komórek przy brzegu, kolumna po śladzie czoła (§4.6) |
| Mur pod kątem rozpada się na schodki | Odcinki obrócone do najbliższej wielokrotności 45° | Kierunek z osi głównej sąsiednich komórek (§5) |
| Taczki w kolejce przed zamkiem | Wszyscy tragarze oddają towar w jednym punkcie | 10 stanowisk wokół zamku (§4.7) |
| Szturm twierdzy przegrany przez bota, nie przez bilans | Bot goni wypad pod wieże | Bot bije tylko poza zasięgiem murów, szturm dopiero po wyłomie (§4.7) |
| Oddziały czekają w nieskończoność przy grobli | Czekający stoją przy wylocie, którym ma wyjść idący z przeciwka | Najwyżej 30 s czekania, potem 45 s przejścia mimo kolejki |
| Kierunek oddziału przeskakuje o 180° przy przeciąganiu | Zwrot wybierany „od środka oddziałów” | Stały zwrot: w lewo od przeciągnięcia (§4.6) |
| Długie złożone polecenia w powłoce odrzucane | Kontrola bezpieczeństwa narzędzia | Dzielić na krótsze kroki |

## 10. Nowa gra z gotowych assetów: kolejność pracy

1. `node tools/pack-assets.mjs`, rozpakować `marchland-assets.zip`, uruchomić `example/` (serwer HTTP) i
   obejrzeć każdy model i klip.
2. Nowy projekt Vite + three.js r186 (`three/webgpu`), skopiować `models/`, `textures/` i
   `loader/marchland-assets.js`. Pierwsza scena: teren z `textures/meadow`, kilka postaci z `rigged()`.
3. Do kilkudziesięciu postaci wystarczy `rigged()`. Powyżej przenieść skinning instancjonowany z §4.4
   (`boneTexture` i `skinnedMaterial` z `armyView.ts`): jeden mesh na rodzaj, klatka na instancję.
4. Budynki przez `building()` (triplanar ze skanów). Dla wydajności i spójności przenieść warstwy tekstur
   tablicowych z §3 (`surfaces.ts`, `surfaceModel.ts`).
5. Nowe postacie i ruchy: Mixamo (Without Skin, In Place) i `tools/blender/rigged.py`; zwierzęta i modele
   z własną animacją przez `baked.py`. Każdy nowy plik od razu z podpisem w `CREDITS.md`.
6. Przed publikacją: `CREDITS.md` w grze jako ekran „Autorzy”. Paczki samej w sobie nie publikować
   (licencja Mixamo).
