# Marchland — podręcznik gry

Wszystko, co gracz widzi i czym steruje: menu i ustawienia, ekran gry z każdą liczbą na nim, panele, sterowanie
myszą, klawiaturą i dotykiem, prowadzenie wojska, gospodarka w skrócie, animacje pracy i walki, kampania.
Wszystkie zasady (walka, morale, ostrzał, oblężenie, ruch, komputer, kampania) z liczbami: [RULES.md](RULES.md).
Liczby reguł (ceny, siła jednostek, produkcja) są w dokumentach generowanych z `src/config.ts`:
[UNITS.md](UNITS.md), [BUILDINGS.md](BUILDINGS.md), [ECONOMY.md](ECONOMY.md); jak gra jest zrobiona
(techniki) — w [PLAYBOOK.md](PLAYBOOK.md); misje — w [CAMPAIGN.md](CAMPAIGN.md). Napisy w nawiasach
„tak” są dokładnie tymi z polskiej wersji gry.

---

## 1. Menu główne

Ekran tytułowy („Marchland”) ustawia grę przed startem. Wybór jest zapamiętany do następnej gry na tym
urządzeniu (grafika) albo przez adres strony (mapa, zamek).

| Wiersz | Wybory | Co zmienia |
|---|---|---|
| **Poziom** | Łatwy · Normalny · Trudny | tempo pracy miasta komputera (×0,7 / ×1 / ×1,35) i wielkość jego fal ataku |
| **Grafika** | Ultra (tylko komputer) · Wysoka · Niska · Bardzo niska | patrz niżej; wybór z menu wygrywa z `q=` w adresie i jest zapamiętany |
| **Tryb** | Potyczka · Szybka bitwa · Obrona · Samouczek · Kampania | rodzaj gry (§1.1) |
| **Przeciwnik gra** | z umiarem · jak budowniczy · jak najeźdźca | charakter komputera: budowniczy atakuje później większymi falami (×1,5 ludzi, ×1,35 czasu), najeźdźca wcześniej mniejszymi i co 150 s wysyła oddział palić budynki na skraju miasta |
| **Epoka na start** | Średniowiecze · Wczesna nowożytność · XIX wiek | potyczka od razu w późniejszej epoce: zamek 4 albo 5, gotowe koszary epoki i zapas na rusznikarnię, muszkiety i proch (§7.6); komputer też |
| **Mapa** | Otwarte pole · Przeprawa · Bór · Dolina · Trzech panów | układ mapy (§1.2); *Twierdza* jest tylko w kampanii |
| **Zamek** | 1. Róg · 2. Zachód · 3. Południe | miejsce zamku gracza; zamek komputera stoi zawsze naprzeciw (ten sam układ obrócony o pół koła); obok mała mapka z oboma zamkami, górami i skałami |

Wiersze *Przeciwnik gra*, *Mapa* i *Zamek* znikają w kampanii; w ich miejscu jest **lista misji** (§10). W szybkiej
bitwie zastępuje je wybór armii (§1.3).
Pod spodem: **Graj**, **Wczytaj grę** (gdy jest zapis: z jego mapą i czasem gry), skrót **Sterowanie**
i numer wersji.

**Grafika — co robi każdy poziom:**

| | Ultra | Wysoka | Niska | Bardzo niska |
|---|---|---|---|---|
| gęstość pikseli | do 2 ×, co najmniej 1,25 × | do 2 × | do 1,5 × | 1 × |
| cienie | tak (mapa 4096) | tak (mapa 2048) | tak (1024) | nie |
| trawa przy kamerze | najgęstsza, do 82 m | gęsta, do 52 m | rzadsza, do 34 m | nie |
| kępy trawy i kwiaty na łące | do 400 m od kamery, gęstsze | do 260 m | do 200 m, rzadsze | do 170 m, najrzadsze |
| cień w zakamarkach (tylko WebGPU) | dokładniejszy | tak | nie | nie |
| wygładzanie | czasowe (TRAA, tylko WebGPU) | czasowe (TRAA, tylko WebGPU) | zwykłe | nie |
| las i drobiazgi | pełniejsze korony, więcej krzaków | pełne | ok. połowa | ok. połowa |
| ludzie i domy z daleka | pełne modele dwa razy dalej | pełne z bliska | pełne z bliska | pełne z bliska |
| teren | pełne powierzchnie, gęstsza siatka | pełne powierzchnie | pełne | lekki shader (słabe tablety) |

„Ultra” jest dla komputera z mocną kartą graficzną: rysuje około dwóch razy więcej niż „Wysoka”. Menu nie pokazuje jej na tablecie
ani telefonie, a na komputerze domyślna zostaje „Wysoka”.

Niezależnie od wyboru „regulator klatek” obniża rozdzielczość, gdy klatki się spóźniają. Gdy WebGPU nie
ruszy, gra sama przechodzi na WebGL2 i pokazuje okno z raportem grafiki do wysłania.

### 1.1 Tryby

- **Potyczka** — miasto przeciw miastu komputera; wygrywa ten, kto zburzy zamek przeciwnika.
- **Szybka bitwa** — bez miasta i budowania, kilka minut (§1.3).
- **Obrona** — 30 minut przeciw falom (pierwsza po 7 min, potem co 4 min, coraz większe); komputer nie
  buduje. Pasek u góry: „Obrona: do końca mm:ss · fal N · następna za N s”.
- **Samouczek** — 7 kroków od drwala do koszar; pasek u góry pokazuje bieżący krok i odhacza go sam.
- **Kampania** — 6 misji jednej wojny (§10).

### 1.2 Mapy

| Mapa | Co na niej jest |
|---|---|
| Otwarte pole | pagórki, dwa wzgórki po bokach pola, masywy w wolnych rogach, skały |
| Przeprawa | rzeka przez środek: grobla w środku i dwa brody po bokach |
| Bór | las prawie wszędzie, polana przy każdym zamku i wąska droga między nimi |
| Dolina | dwa grzbiety gór wzdłuż drogi między zamkami, przełęcz przy drugim końcu |
| Twierdza (kampania) | zamek wroga na płaskowyżu, bez jeziora, złóż i lasu wokół |
| Trzech panów | większa mapa (860 m zamiast 680 m), trzy zamki w trójkącie: gracz na południu, dwa komputery (czerwony i złoty) |

**Trzech panów: każdy z każdym.** Każdy komputer walczy z obydwoma pozostałymi. Falę wysyła na tego, czyje
wojsko stoi u jego zamku; inaczej na słabszego (mniej ludzi pod bronią, trochę też liczy się odległość). Gdy
drugi komputer już maszeruje na kogoś, ten ktoś liczy się dla niego jak silniejszy o 40 ludzi, więc rzadko obaj
spadają na jednego. Punkty w środku stoją między dwoma zamkami, tak samo daleko od obu. Gdy padnie zamek
komputera, jego wojsko się rozchodzi, ludzie odchodzą, a miasto zostaje spalone (ruiny); wygrywa ten, czyj
zamek ostał się ostatni. Upadek własnego zamku to porażka.

Na każdej mapie są trzy **punkty do zajęcia** w środku: bogata kopalnia (ruda), kamieniołom w polu (kamień),
wieś (złoto i zboże). Oddział postawiony przy punkcie na 20 s, bez wroga w promieniu 30 m, zajmuje go; punkt
daje towary co minutę, dopóki nie zajmie go przeciwnik. Maszt nad punktem ma barwę właściciela.

**Cel potyczki** (wiersz „Cel” w menu, zapamiętany): **Zamek** (wygrywa ten, kto zburzy zamek wroga) albo **Zamek lub
ziemie**: wygrywa też ten, kto łącznie przez 12 minut trzyma co najmniej 2 z 3 punktów. Z wszystkimi trzema zegar biegnie
dwa razy szybciej, bez dwóch stoi, ale nigdy się nie cofa. Zegary obu stron są w pasku u góry; na 5, 2 i 1 minutę przed końcem
gra ostrzega. Komputer też tak wygrywa, a gdy ty władasz dłużej niż ćwierć potrzebnego czasu, rzuca wojsko z domu na
najbliższy punkt, zamiast czekać na następną falę. W adresie: `&goal=land`.

**Pogoda** (wiersz „Pogoda” w menu, też w obronie i szybkiej bitwie): **Zmienna** (domyślnie: pogodnie i niepogoda na zmianę),
**Pogodnie**, **Deszcz**, **Mgła**, **Wichura**. Działa tak samo na obie strony. Co się dzieje, pokazuje znak przy zegarze
(dotknij go, a gra powie, co zmienia):

| Pogoda | Co zmienia |
|---|---|
| **Deszcz** | łuki i kusze niosą o 15% bliżej i mniej celnie; broń palna i działa ładują o połowę dłużej; poza drogami błoto: piechota −12%, konnica −20%, działa −35% prędkości; szarża słabsza o 40% |
| **Mgła** | strzela się na 60% zasięgu (działa na 75%) |
| **Wichura** | strzały mniej celne; z wiatrem niosą o 15% dalej, pod wiatr o 15% bliżej; wiatraki mielą o 35% szybciej |

Wiatr wieje zawsze w tę samą stronę: pokazują go dym i chorągwie. Kampania i samouczek mają zawsze pogodne niebo.
W adresie: `&weather=changing|clear|rain|fog|gale`.

**Wydarzenia** (wiersz „Wydarzenia” w menu, potyczka i obrona; domyślnie **Tak**):

- **Karawana kupców.** Co kilka minut trzy wozy jadą przez środek mapy. Postaw przy nich oddział na 5 s, bez wroga w pobliżu, a pojadą do
  twojego zamku i oddadzą ładunek: złoto i jeden towar (żelazo, broń, kolczugi, konie, deski, kamień, łuki albo chleb). Po drodze wróg może
  je odbić, a ty jemu. Kupców nikt nie atakuje. Na minimapie to mrugające kółko, nad wozem jest chorągiew w barwie straży.
- **Co spotyka kraj** (u wszystkich naraz): urodzaj, jarmark, wędrowni mistrzowie, zaraza, ochotnicy, susza z pożarem. Znak ★ przy zegarze
  mówi, co się dzieje, jak długo i co to daje.

W adresie: `&events=on|off`.

### 1.3 Szybka bitwa

W menu wybierasz wielkość (mała 500, średnia 900, duża 1500, ogromna 3000 złota na armię), epokę, mapę (każdą poza Trzema
panami), styl armii wroga i własną armię: gotową (mieszana, piechota, strzelcy, jazda) albo złożoną po oddziale
przyciskami **+** i **−**. Najwyżej 16 oddziałów i 200 ludzi. Jazda i działa kosztują tu mniej niż w mieście,
strzelcy więcej (w równej walce o tyle różni się ich wartość). Poziom trudności zmienia złoto wroga (×0,8 / ×1 / ×1,25).

**Ogromna bitwa** (w menu tylko na komputerze): około 300 ludzi po każdej stronie. Oddziały są dwa razy liczniejsze (24 pieszych, 16 konnych)
i dwa razy droższe, działa bez zmian, więc dowodzi się tak samo wieloma oddziałami co w dużej. W późniejszych epokach złota jest więcej
(×1,2 i ×1,6), bo ich broń jest droższa. Trudny wróg ma do 20 oddziałów i 375 ludzi.

1. **Ustawianie.** Zegar stoi. Zaznacz oddział i wskaż miejsce po swojej stronie pola: staje tam od razu (przeciągnięcie
   prawym przyciskiem ustawia linię i jej przód, jak zawsze). Szyk, szeregi i postawę też można już wybrać. Rozkaz ataku czeka
   na znak.
2. **„Do boju!”** (pasek u góry albo panel). Komputer daje najpierw pograć swoim działom, potem idzie linią w tempie
   najwolniejszych, a jego jazda objeżdża skrzydło i uderza na strzelców i działa.
3. **Koniec**, gdy po jednej stronie przez 10 s nic nie stoi w szyku. Na ekranie: czas, pokonani, straty; **Jeszcze raz**
   (te same armie; styl losowy losuje się na nowo) albo **Menu**.

Nie ma towarów, żołdu, głodu, punktów ani zamków. Generał, morale, zmęczenie i weterani działają jak zwykle.

### 1.4 Adres strony (dla zaawansowanych)

`?map=field|river|forest|valley|fortress`, `&start=0|1|2`, `&mode=campaign&mission=N`, `&mode=battle&size=small|medium|large|huge&army=pikemen.2-archers.3&foe=any|balanced|foot|shot|horse&age=1|2|3`, `&q=ultra|high|low|minimal`,
`&lang=pl|en`, `&gl` (wymusza WebGL2), `&seed=N` (te same losowania), `&hour=0–24` (stała pora dnia), `&autostart` (bez menu), `&debug`
(okno `window.__debug` do pomiarów), `&scene=battle|town` (gotowa sytuacja do zrzutów).

## 2. Menu w czasie gry (przycisk „Menu” albo Esc bez zaznaczenia)

Gra staje. **Wznów**, **Zapisz grę** (jeden zapis w przeglądarce; napis „Zapisano” albo „Przeglądarka nie
przyjęła zapisu”), **Od nowa**, **Test wydajności** (około 36 s: kamera staje kolejno nad zamkiem, punktem
zbiórki, polem, z bliska, nad zamkiem wroga i nad całą mapą; potem tabela: klatki na sekundę, 95. percentyl czasu
klatki, czas procesora na klatkę, wywołania rysowania, trójkąty — przycisk **Kopiuj** kopiuje ją do schowka; to samo
robi adres `?bench`, np. `?autostart&scene=battle&q=low&bench`), a w ustawieniach:

| Ustawienie | Wybory |
|---|---|
| **Głośność** | 0 · 30% · 60% · 100% (całość) |
| **Odgłosy okolicy** | 0 · 30% · 60% · 100% (wiatr, deszcz, ptaki, miasto; §8.4) |
| **Muzyka** | 0 · 30% · 60% · 100% |
| **Limit klatek na sekundę** | Bez limitu · 30 · 60 · 120. Limit oszczędza prąd i ucisza wentylator; gra liczy się tak samo szybko. „Test wydajności” zawsze mierzy bez limitu |
| **Pełny ekran** | Tak · Nie (tylko w `Marchland.exe`; to samo robi F11, wybór zostaje na następny raz) |
| **Krawędź ekranu** | przesuwa · nie (czy mapa jedzie, gdy mysz dotknie brzegu ekranu; na dotyku zawsze wyłączone) |
| **Pora dnia** | Zmienna · Rano · Południe · Popołudnie · Wieczór · Noc. „Zmienna”: dzień mija razem z grą (45 min dnia, 4 min nocy, liczone w czasie gry). Zmienia tylko obraz, nie zasady |

W `Marchland.exe` jest też przycisk **Wyjdź z gry** (tu i w menu głównym). Niezapisana gra przepada.

Na dole: wersja, czas wczytania i bieżąca grafika. Ustawienia zostają w przeglądarce.

**Koniec gry:** „Zwycięstwo” albo „Porażka”, czas, pokonani wrogowie, straty własne, „Od nowa”.
**Koniec misji:** „Misja wygrana/przegrana”, gwiazdki (misja 1: do 3, pozostałe do 2), czas, pokonani, straty,
„Następna misja” / „Spróbuj jeszcze raz” / „Lista misji” i notka o tym, co idzie do następnej misji.

---

## 3. Ekran gry

### 3.1 Pasek u góry

**Zasoby** (lewa część): 21 towarów w trzech grupach — budulec i złoto (złoto, drewno, deski, kamień), żywność
(zboże, mąka, chleb, ryby, mięso, kiełbasy, winogrona, wino, piwo), rzemiosło i wojsko (skóry, zbroje skórzane,
ruda, żelazo, broń, kolczugi, łuki, konie). Każdy to ikona, nazwa i liczba w zamku (i składach). Przycisk
**Aa** przełącza „same ikony” albo „ikony z nazwami” (na wąskim ekranie pasek zawija się w dwa rzędy).

**Prawa część:**

| Pole | Znaczenie |
|---|---|
| `Ludzie N (wolni M)` | wszyscy mieszkańcy; wolni = tragarze i budowniczowie bez zadania, z których można powołać wojsko |
| `R / P racji/min` | racje jedzenia w zamku / ile miasto zjada na minutę; na czerwono, gdy jest głód |
| `Wojsko n/limit` | żołnierze w polu i w wieżach / największa armia strony (100, w kampanii 200) |
| `mm:ss` | czas gry |
| ⏸ | aktywna pauza (Spacja): bitwa staje, rozkazy można wydawać |
| 1× 2× 3× | tempo gry |
| ⟲ ⟳ | obrót mapy (Q, E) |
| Menu | menu w czasie gry |

### 3.2 Paski i komunikaty

- **Pasek trybu** pod paskiem zasobów: pauza („Pauza · wydawaj rozkazy (Shift + prawy: do kolejki) · Spacja
  wznawia”), obrona, samouczek albo misja (np. trybut z towarami i odliczaniem, „gwardia: 2 (40 ludzi) · mury
  całe · odsiecz za 14:59”). Każdy da się zamknąć krzyżykiem.
- **Komunikaty** po prawej, zielone (dobre) i czerwone (złe): budowa ukończona, nowy oddział, nasz oddział
  ucieka / zebrał się / rozbity, wróg ucieka, głód, brak żołdu, mur przebity, punkt zajęty, alarmy (pełne
  podwórze, drwal bez drzew, wróg w osadzie). Przy wielu jest przycisk **pokaż** — kamera jedzie na miejsce.
- **Podpowiedź** na dole panelu: co robią przyciski myszy w tej chwili (inna na dotyku).
- **Dymek** po najechaniu na mapę: budynek (nazwa, poziom, właściciel), oddział (rodzaj, ludzie, czyj), punkt
  (kto trzyma, kto zajmuje i ile %), złoże kamienia/rudy, las, jezioro, góry, skała.

### 3.3 Karty nad oddziałami

Nad chorągwią każdego oddziału (swojego i wroga) wisi karta:

- **znak rodzaju** na tle barwy strony (ramka też w barwie strony): ⛨ milicja, ↟ pikinierzy, ➶ łucznicy,
  ⚔ miecznicy, ⇞ lancknechci, ⌖ kusznicy, ♞ lekka jazda, ♛ rycerze (ciężka jazda), ⇶ armata, ☄ moździerz;
- **gwiazdki** doświadczenia (★ zaprawieni, ★★ weterani);
- **pasek siły** (żywi / skład początkowy) w kolorze morale: zielony — dobrze, żółty — słabnie, czerwony —
  bliski ucieczki; karta oddziału, który ucieka, jest przygaszona, a pasek szary;
- **zaznaczenie**: jasna poświata; zaznaczona karta leży nad innymi;
- **■** pod kartą zaznaczonego oddziału w ruchu: zatrzymuje go w miejscu;
- **znak kłopotu** w rogu: ⚑ ucieka, ✕ bez kapitana, ¤ żołd zaległy;
- **krój chorągwi** (na karcie i na polu): Twoja prostokątna, druga strona z jaskółczym ogonem, trzecia (mapa
  Trzech panów) trójkątna — strony odróżnia kształt, nie tylko barwa.

Lewy klik w kartę zaznacza oddział (z Shift dodaje), prawy klik w kartę wroga — atak na niego.

**Pasek oddziałów** (nad dolnym panelem): karta każdego Twojego oddziału, zawsze widoczna — znak rodzaju,
gwiazdki, postawa (⛨ tarcze, ⋔ ściana pik), znak kłopotu, pasek siły i pasek morale (niebieski — dobrze, żółty,
czerwony); zaznaczone podświetlone. Klik zaznacza (Shift dodaje), dwuklik zaznacza i przenosi kamerę do oddziału;
dymek mówi, co oddział robi. Przy wielu oddziałach pasek się przewija.

### 3.4 Minimapa

Lewy dolny róg: teren, zamki, oddziały w barwach stron (zaznaczone jaśniej), punkty, ślad tego, co widzi
kamera. Klik przenosi kamerę.

### 3.5 Na mapie

Zaznaczony oddział ma pod sobą obrys; podgląd budynku w ręce jest zielony (można) albo czerwony (z powodem
w podpowiedzi); przy przeciąganiu frontu widać belkę każdego oddziału i znacznik kierunku; zaznaczony punkt ma
żółty okrąg; kolejka rozkazów (Shift) pokazuje kolejne miejsca. Wyłom w murze to sterta gruzu.

---

## 4. Panel dolny

Bez zaznaczenia panel ma cztery zakładki. Panel ma dwie części: **po lewej rodzaj** (zakładki Buduj, Werbunek,
Produkcja, Budynki w wąskiej kolumnie, a przy Buduj obok niej grupy: Osada, Żywność, Surowce, Broń i wojsko, Obrona
i drogi), **po prawej wybór** (budynki grupy, jednostki, towary), a pod nim podpowiedź; przewija się tylko wybór.

**Zwiń (▾)** w prawym górnym rogu panelu chowa go do małej karty ▴ przy dolnej krawędzi; gra pamięta to
między uruchomieniami, a panel otwiera się sam, gdy zaznaczysz coś nowego. Na niskim ekranie (telefon poziomo,
wysokość do 520 px) górny pasek mieści się w jednym wierszu (zasoby przewijają się w bok, przyciski zostają po
prawej), panel zajmuje najwyżej jedną trzecią wysokości, a przyciski budowy są jednowierszowe.

### 4.1 Buduj

Grupy: **Osada** (chata, skład, targ, karczma, kaplica, studnia), **Żywność**, **Surowce**, **Broń i wojsko**,
**Obrona i drogi** (wieża, droga, mur, brama). Każdy przycisk: nazwa i koszt (ikony towarów; brakujący na
czerwono). Dymek: do czego służy i co z czego robi. **Siatka (T)**: miasto w szachownicę (jak w
mediveal-village). Budynki przyciągają się do działek co 16 m, zebranych w kwartały 2×2; między kwartałami
biegną ulice szerokie na 4 m (dwa pasy drogi), a wokół zamku jego plac (kwartał 3×3 działki). Każda działka leży
w narożniku kwartału, więc ma ulicę z dwóch stron: drzwi patrzą na tę bliższą kierunkowi do zamku, R wybiera
drugą. Siatka tylko ustawia budynek; **drogi gracz kładzie sam** (Droga, G). Podgląd pokazuje działki sąsiednie.
**Droga wytycza się sama**, gdy siatka jest włączona: wskaż dwa budynki, a trasa pójdzie od drzwi do drzwi, środkiem
między działkami (kropkami), po ulicach, które już leżą (te nic nie kosztują), i ominie domy, pola, skały i wodę. Końce
przyciągają się do drzwi (5 m), do istniejącej ulicy (4 m) i do linii ulic (4 m); przy zamku trasa sama wybiera jego
bok. Ten sam budynek kliknięty dwa razy łączy się z najbliższą ulicą albo z zamkiem. Shift prowadzi dalej z ostatniego
miejsca. Przy wyłączonej siatce (T) droga idzie prosto od punktu do punktu.
Komputer i gotowe miasta misji 1–2 kładą ulice same, zawsze **od skrzyżowania do skrzyżowania**: cały bok
kwartału, na który patrzą drzwi, i dalej najkrótszą drogą przez ulice, które już leżą, do placu zamkowego.
Plac wokół zamku jest brukowany i stoi równo z siatką, tak jak zamek. Do budynków poza siatką (zagroda w polu, drwal, kamieniołom, rybak) komputer i gotowe miasta
wydeptują **polną drogę**: prosto od drzwi do najbliższej ulicy, węższą i bez bruku, za darmo (idzie się nią
1,2× szybciej, ulicą 1,4×). Gdy coś stanie na polnej drodze, jej odcięty kawałek zarasta i powstaje nowa.

**Poziomy** widać na mapie: każdy budynek rośnie z poziomem, a zamek zmienia wygląd na każdym — drewniany gród na
kopcu (1), kamienna wieża w murze (2), zamek (3), zamek z basztami działowymi i kurtyną od frontu (4), zamknięty
pierścień z bastionami (5).

**Zagroda i winnica** zajmują od razu ziemię na wszystkie poziomy (pola rosną do poziomu 3) (paski za budynkiem, aż do wody, lasu,
skały albo innego budynku; co najmniej 4). Podgląd pokazuje paski w kolorach poziomów: zielone — uprawiane od
poziomu 1, bursztynowe — od poziomu 2, jasne — od poziomu 3. Na mapie ziemia czekająca na wyższy poziom ma
wydeptaną miedzę dookoła: jest zajęta, nic na niej nie stanie, a ulepszenie zawsze ma gdzie urosnąć.

**Stawianie:** wybierz, wskaż miejsce, lewy klik stawia (z Shift — kolejne), R obraca (z siatką o 90°), prawy
klik albo Esc anuluje. Podgląd pokazuje **obszar, który budynek zajmie** (jasny kwadrat, czerwony, gdy nie wolno),
i **wejście** (żółty znacznik przed drzwiami i **żółta strzałka** w stronę, w którą patrzą drzwi): obraca się razem z budynkiem, żeby wejście nie trafiło na drogę ani
w inny budynek. Na przyciskach budynków w menu jest **licznik**: ile ich stoi, a po „+” ile jest w budowie. Na dotyku stuknięcie w mapę tylko **zaznacza miejsce**:
budynek czeka tam, a nad nim pojawiają się **✓ Tak** i **✕ Nie**, pod nim **⟳ Obróć**. Środek między nimi jest pusty, a
przyciski półprzezroczyste, więc widać budynek, jego obszar i znacznik wejścia przy obracaniu. Na siatce drzwi muszą patrzeć na ulicę: Obróć przechodzi do następnego takiego kierunku, a gdy
kwadrat ma tylko jedną ulicę, mówi o tym. Tak stawia (przygaszone,
gdy tu nie wolno; powód w podpowiedzi), Nie odkłada budynek, stuknięcie gdzie indziej przesuwa miejsce. Ten sam
budynek w menu też anuluje.

**Brama** stoi we własnym murze albo sama na wolnym terenie (R obraca ją o 90°; kosztuje wtedy także kamień na
swój kawałek muru); mur doprowadza się do niej później.

**Droga (G) i mur:** odcinek od punktu do punktu: klik — początek, klik — koniec. Z Shift koniec jest
początkiem następnego odcinka (ciąg). Prawy klik / Esc / ponowny wybór narzędzia anuluje początek, drugi raz
kończy budowę. Koszt: kamień za każde 10 m (w przycisku). **Brama:** klik we własny mur; 10 m.

### 4.2 Werbunek

Każda jednostka: znak, nazwa, koszt (złoto i ekwipunek). Wyszarzona z powodem: „(koszary poz. N)”,
„(ludwisarnia poz. N)”, „(w zamku, bez koszar)” dla milicji, brak ludzi, pełna armia. Dymek: opis i „Dobrzy
na: … Słabi na: …”.

**Zamów uzbrojenie** ×1 / ×2 / ×5: warsztaty zrobią sprzęt na tyle oddziałów i staną (§7.1).
**W szkoleniu:** kolejka (do 3 oddziałów) i ilu rekrutów jeszcze idzie do koszar albo ile sekund zostało (§7.2).

### 4.3 Produkcja

Na górze **Transport**: poziom (na plecach / wózki ręczne / wozy konne), ładunek tragarza, szybkość,
przycisk ulepszenia z kosztem (wozy wymagają zamku poziomu 2).

Tabela towarów:

| Kolumna | Znaczenie |
|---|---|
| w zamku | zapas w zamku i składach |
| na podwórzach | gotowe towary czekające przy warsztatach na tragarzy |
| wytwarza /min | produkcja z ostatnich 2 minut |
| bilans /min | zmiana zapasu na minutę (czerwony, gdy ubywa) |
| priorytet | ▲ tragarze noszą ten towar najpierw · zwykły · ▼ na końcu |
| zamówione | − ∞ +: ile jeszcze zrobić; ∞ bez limitu, 0 wstrzymane. Warsztaty broni zaczynają od zera |

**Zatory:** warsztaty, które stoją, zebrane po rodzaju i powodzie („Kuźnia: Czeka na surowiec (brak:
żelazo)”, „Podwórze pełne — czeka na tragarzy”, „Brak pracownika”…), każdy z **pokaż**.

### 4.4 Budynki

Lista rodzajów: liczba, poziomy (np. „2×1 1×2”), ile w budowie, ile stoi (na czerwono), towary na podwórzach,
zużycie na minutę przy pełnej pracy, priorytet rodzaju ▲·▼ (który warsztat pierwszy dostaje surowiec). Klik
w wiersz: kamera do następnego budynku tego rodzaju i jego panel.

### 4.5 Panel budynku (klik w budynek)

- **Nagłówek:** nazwa · poziom N/3 · stan: *Pracuje*, *Budowa: x% · drewno/kamień dostarczone/potrzebne*,
  *Wstrzymany*, *Brak pracownika*, *Czeka na surowiec*, *Podwórze pełne — czeka na tragarzy*, *Brak dorosłych
  drzew w zasięgu*, *Zamówienie wykonane — czeka na następne*; chata: mieszkańcy x/y i głód; koszary: szkoli poziom N.
- Opis z recepturą (co z czego, ile na cykl).
- **Skład** (surowce w warsztacie) i **Podwórze** (gotowe towary); chata: zapasy jedzenia.
- Wieża: **Załoga** x/4 (rodzaj), **Wyprowadź załogę**. Zagroda: **Pola** obrabiane/wszystkie.
- Przyciski: **Ulepsz** (koszt następnego poziomu), **Obróć (R)** (tylko w pierwszej budowie),
  **Wstrzymaj/Wznów**, **Rozbierz**. Koszary i ludwisarnia mają pod spodem werbunek, targ — **Sprzedaj /
  Kup** po 10 każdego towaru (60% / 160% wartości).
- **Ruina** (kampania): „ruina”, opis, **Odbuduj (½ ceny)**, **Rozbierz**.

### 4.6 Panel zamku (klik w zamek)

„Zamek · poziom N/3”, wytrzymałość, **zasięg budowy** (m), **koszary do poziomu**, **żołd /min** (w nawiasie
zaległy), postęp rozbudowy. **Rozbuduj zamek**: koszt; wyższy poziom daje dalszy zasięg, mocniejsze mury,
szybsze strzały łuczników z murów i wyższe koszary (60 s budowy).

### 4.7 Panel wojska (gdy zaznaczone są oddziały)

- **Stój (H)** · **Całe wojsko (Ctrl+A)** · **Odznacz (Esc)**.
- Karta każdego zaznaczonego oddziału: znak i gwiazdki, nazwa, **ludzie x/skład**, **stan** (stoi, maszeruje,
  biegnie, atakuje, szturmuje, walczy, ucieka, przezbraja się → rodzaj (s), czeka na uzupełnienie), stopień
  (zieloni/zaprawieni/weterani), „bez kapitana”, **pasek morale** (kolor jak wyżej), **cienki pasek zmęczenia**,
  **×** — odznacz ten oddział. Klik w kartę: zaznacz tylko ten.
- **Połącz** (kampania): przy dwóch lub więcej oddziałach tego samego rodzaju.
- **Tempo:** Marsz · Bieg. **Szeregi:** 2 · 3 · 4 · 6 (piechota). **Szyk:** Prostokąt · Klin (jazda) ·
  Luźny (piechota). **Postawa:** Zwykła · Tarcze (milicja, pikinierzy, miecznicy, lancknechci, kusznicy) · Ściana pik
  (pikinierzy, lancknechci). **Strzelanie:** Dowolne · Na rozkaz (strzelcy i działa).
- Jeden zaznaczony oddział: **⚑ Wódz tutaj** (wódz armii jedzie odtąd z tym oddziałem: oddziały do 45 m od niego mają
  +6 morale, a gdy oddział wodza ucieknie albo zginie, cała armia traci 10 morale; bez wyboru gracza wodza dostaje
  najsilniejszy oddział, gdy armia ma ich 3; nad oddziałem wodza większy sztandar), **Uzupełnij** (koszt i ilu
  brakuje) i **Przezbrój** (na co, koszt; tylko przy koszarach).
- Działa: notka, jak nimi strzelać.

---

## 5. Sterowanie

### 5.1 Klawiatura

| Klawisz | Działanie |
|---|---|
| W A S D / strzałki | przesuwanie mapy |
| Q / E | obrót mapy |
| + / − | przybliżenie, oddalenie |
| Spacja | aktywna pauza |
| H | stój (zaznaczone oddziały) |
| B | marsz albo bieg dla rozkazów |
| Ctrl+A | całe wojsko |
| Esc | anuluj narzędzie / odznacz / menu |
| R | obróć budynek (w ręce albo w pierwszej budowie) |
| G | droga |
| T | siatka |
| Shift | dodaj do zaznaczenia; rozkaz do kolejki; stawiaj kolejne budynki; ciąg odcinków drogi/muru |
| Ctrl | odznacz kliknięciem lub ramką; z prawym przeciągnięciem: front |
| 1–9 | zaznacz grupę (dwa razy szybko: kamera do niej) |
| Ctrl+1–9 | zapamiętaj grupę (i jej szyk, gdy oddziałów jest kilka) |
| F5–F8 / Ctrl+F5–F8 | wróć do widoku / zapamiętaj widok kamery |
| F3 | pomiar wydajności |

### 5.2 Mysz

| | Działanie |
|---|---|
| lewy klik | zaznacz oddział / budynek / zamek; dwuklik w oddział: wszystkie tego rodzaju na ekranie |
| lewy przeciągnięty | ramka zaznaczenia |
| prawy klik | marsz; na wroga — atak; na wrogi budynek — szturm; na własną wieżę (strzelcy) — załoga; na wrogi mur (działa) — ostrzał; dwa kliknięcia — bieg |
| prawy przeciągnięty (z zaznaczeniem) | front i kierunek nowej linii (§6.2) |
| prawy przeciągnięty (bez zaznaczenia) | obrót i pochylenie kamery |
| środkowy | przesuwanie mapy |
| kółko | zoom do kursora: od 9 m (z bliska widok poziomieje, kamera przechodzi nad dachami) aż do widoku całej mapy |

### 5.3 Dotyk (tablet, telefon)

| Gest | Działanie |
|---|---|
| jeden palec | przesuwa mapę |
| dwa palce | przybliżają (szczypanie) i obracają (skręt) |
| stuknięcie | zaznacza; z zaznaczonym wojskiem — marsz tam (dwa stuknięcia — bieg); na wroga — atak |
| stuknięcie w zaznaczony oddział | odznacza go |
| przytrzymanie palca (⅓ s, krótka wibracja) i przeciągnięcie | front i kierunek, jak prawym przyciskiem |
| × na karcie / ■ pod kartą | odznacz / stój |

---

## 6. Wojsko

### 6.1 Skąd się bierze

Żołnierze to mieszkańcy: werbunek zabiera wolnych ludzi z miasta (zawsze kilku zostaje). Rekruci idą do
koszar (milicja — do zamku, załogi dział — do ludwisarni), biorą sprzęt z zamku i formują oddział.
Oddział: 12 pieszych albo 8 jeźdźców (w kampanii dopełniany do 20). Wyższe jednostki wymagają koszar
wyższego poziomu, a te — zamku. Siła, ceny i kto kogo bije: [UNITS.md](UNITS.md).

### 6.2 Rozkazy

- **Marsz / bieg** — prawy klik w teren (dwa — bieg, albo B przełącza tempo). Bieg szybszy, ale męczy.
- **Front przeciągnięciem** — prawy przycisk przeciągnięty z zaznaczonymi: przeciągnięcie wyznacza front,
  oddział patrzy w lewo od kierunku przeciągnięcia (w prawo przeciągasz → patrzy od kamery). Pełne koło obraca
  szyk płynnie przez 360°. Kilka oddziałów staje w jednej linii obok siebie (albo w zapamiętanym szyku).
- **Atak** — prawy klik w oddział wroga (podchodzą biegiem; strzelcy stają w zasięgu i strzelają).
- **Szturm budynku** — prawy klik w budynek albo zamek wroga.
- **Ostrzał muru** — działa i moździerze: prawy klik w mur wroga; strzelają, aż powstanie wyłom.
- **Szturm muru** — piechota do walki wręcz: prawy klik w mur albo bramę wroga. Z drabinami przechodzi górą,
  z taranem wyważa, bez niczego kuje mur ręcznie (bardzo wolno).
- **Na mur** — piechota i strzelcy: prawy klik we własny mur. Wchodzą na pomost za blankami; prawy klik w teren
  sprowadza ich na dół.
- **Załoga wieży** — strzelcy (łucznicy, kusznicy, muszkieterowie, strzelcy): prawy klik we własną wieżę (4 ludzi,
  +1 na każdy poziom wieży; strzelają dalej). Strzelcy innego rodzaju zmieniają załogę.
- **Zasięg:** zaznaczony oddział strzelców pokazuje na ziemi przerywany okrąg swojego zasięgu, a działo klin
  ±15°, w który może strzelać, tak jak stoi (moździerz z najmniejszym zasięgiem).
- **Kolejka** — z Shift rozkaz trafia na koniec kolejki; kolejne punkty widać na mapie.
- **Stój** — H, „Stój (H)” w panelu albo ■ pod kartą.
- **Aktywna pauza** — Spacja: wszystko staje, rozkazy można wydawać.

### 6.3 Zaznaczanie

Klik, ramka, Shift (dodaj), dwuklik (wszystkie tego rodzaju na ekranie), Ctrl+A, grupy 1–9. Odznaczanie:
Esc lub „Odznacz” (wszystkie), × na karcie, Ctrl + klik, Ctrl + ramka; na dotyku stuknięcie w zaznaczony.

### 6.4 Szyk, postawa, tempo

Szeregi 2–6 (głębszy szyk wytrzymuje więcej, płytszy więcej ludzi walczy naraz); klin dla jazdy (szarża
mocniejsza o 60%, obrona słabsza); luźny (strzały trafiają rzadziej o połowę, wręcz słabiej); tarcze (dwa razy
mniej trafień strzał, wolniejszy marsz); ściana pik (oddział stoi, szarża z przodu nie działa, jazda obrywa
podwójnie). Strzelanie dowolne albo na rozkaz.

### 6.5 Ruch: kolumna, przeprawy, kolejka

Gdy na drodze jest woda, skała albo mur, oddział sam szuka drogi (bród, grobla, brama) i idzie **kolumną po
trzech**, która trzyma się śladu czoła; rozwija się w szyk, gdy przejdzie ostatni szereg. Linia za szeroka na
bramę przechodzi kolumną. **Przez jedną przeprawę (bród, grobla, brama) idzie naraz jeden oddział strony**;
reszta czeka 12 m przed nią, najbliższy następny; nikt nie czeka dłużej niż 30 s.

### 6.6 Morale, zmęczenie, doświadczenie, żołd

- **Morale** spada od strat, ostrzału, ataku z flanki i z tyłu, utraty kapitana, głodu i braku żołdu; kaplica
  podnosi morale wszystkich oddziałów strony, a weterani trzymają się dłużej. Złamany oddział **ucieka** do zamku, może się **zebrać** i wrócić; rozbity
  znika.
- **Zmęczenie** rośnie od biegu i walki, spada w marszu i na postoju; zmęczeni walczą słabiej.
- **Doświadczenie**: każdy zabity wróg. ★ zaprawieni i ★★ weterani biją mocniej, celniej strzelają, trudniej
  ich złamać. **Kapitan** (pierwszy człowiek oddziału) trzyma morale; gdy padnie — komunikat.
- **Żołd**: co minutę złoto za każdego żołnierza z zamku; bez złota wojsko traci ducha („Brak złota na żołd”).

### 6.7 Uzupełnianie, przezbrajanie, łączenie

- **Uzupełnij** — przerzedzony oddział dostaje ludzi z miasta przy koszarach (milicja przy zamku): złoto i broń
  za każdego, nowi rozwadniają doświadczenie.
- **Przezbrój** — przy koszarach oddział zmienia rodzaj (np. milicja → miecznicy), płacąc różnicę sprzętu. Ludzie,
  doświadczenie i kapitan zostają, także **między epokami**: piechota średniowiecza bierze muszkiety (koszary 4:
  muszkieterowie), potem broń piechoty liniowej albo strzelców (koszary 5) — od milicji do piechoty liniowej;
  jazda: lekka → dragoni albo huzarzy, rycerze → kirasjerzy albo huzarzy. Przyciski epok pojawiają się, gdy zamek
  wejdzie w tę epokę.
- **Połącz** (kampania) — dwa oddziały tego samego rodzaju, do 30 m od siebie, 5 s bez walki: ludzie
  przechodzą do liczniejszego (do 20); doświadczenie i morale — średnia ważona; nadmiar zostaje z kapitanem.

### 6.8 Mury, bramy, wieże, działa

Mur zatrzymuje wszystkich; swoi przechodzą bramami (skrzydła otwierają się, gdy podchodzą, i zostają zamknięte, gdy
przed bramą stoi wróg). Wróg burzy mur działami albo taranem, a wręcz bardzo wolno; wyłom zostaje gruzem, przez który się przechodzi. Wieża mieści 4 strzelców, którzy z góry
sięgają dalej. Armata bije prosto (kula toczy się i powala kilku), moździerz stromo nad murami (zabójczy, ale
niecelny); oba strzelają z miejsca.

**Drabiny i taran.** Panel zaznaczonej piechoty ma rząd „Na mury”. Oddział staje i robi sprzęt: drabiny 12 s za
15 drewna, taran 25 s za 40 drewna. Potem prawy klik w mur albo bramę wroga. Drabiny stają na szerokości 10 m, piechota
przechodzi po nich na drugą stronę i mogą z nich korzystać inne twoje oddziały piechoty (jazda i działa nie).
Obrońca, który stoi przy drabinach i z nikim nie walczy, zrzuca je. Taran idzie wolno, ale jego daszek zatrzymuje
część strzał, a bramę wyważa w pół minuty. „Porzuć” zostawia sprzęt.

**Ludzie na murze.** Strzelcy na murze sięgają 10 m dalej, blanki osłaniają ich przed większością strzał, a wróg pod
murem ich nie dosięgnie. Piechota na murze zrzuca drabiny. Komputer też szturmuje drabinami i taranem, wszystkimi
naraz, a swoich strzelców stawia na murze, gdy podchodzisz.

**Przodek i pole ostrzału.** Działo maszeruje zaprzęgnięte, a strzela odprzęgnięte. Po rozkazie marszu obsługa
najpierw je zaprzęga, a po zatrzymaniu odprzęga. Każda z tych czynności trwa: działa konne 5 s, falkonety 6 s,
armaty polowe 10 s, armaty 12 s, kolubryny 15 s, moździerz 20 s. W tym czasie działo stoi, nie strzela, a panel
pokazuje „zaprzęga” albo „odprzęga” z pozostałymi sekundami. Działa epok 2–3 ciągną konie przed lawetą (2 przy
falkonetach, 4 przy cięższych), a działa średniowieczne ciągnie obsługa. Odprzęgnięte działo strzela tylko w pasie
±15° od swojego kierunku. Do innego celu obsługa obraca je ręcznie, powoli, a ciężkie działa wolniej. Zanim
przeciwnik podejdzie z boku, warto więc ustawić baterię przodem do niego. Działo nie rusza się do celu, który ma
w zasięgu, ani o mniej niż 2 m: nie traci czasu na zaprzęganie.

---

### 6.9 Pożary

Budynek, który wróg zbije poniżej połowy wytrzymałości, **zaczyna płonąć**: nikt w nim nie pracuje, traci wytrzymałość i po minucie, dwóch
się wali. Większy ogień przeskakuje na sąsiadów, a w wichurę dalej i częściej, z wiatrem.

- **Studnia** (Osada, 25 złota i 15 kamienia) w zasięgu 40 m gasi pożar w około minutę i chroni dachy obok. Każdy poziom: 10 m dalej i szybciej.
- **Deszcz** gasi wszystko.
- **Wróg stojący przy budynku** nie daje gasić: najpierw go odpędź. Działa to też w drugą stronę, gdy ty palisz jego miasto.
- Wieża, studnia, kaplica, katedra i zamek są z kamienia i się nie palą.
- Uszkodzony budynek, zostawiony w spokoju na 45 s, ludzie sami **naprawiają** (do pełna w kilka minut, za darmo).

Gra mówi „Pożar w mieście!” z przyciskiem do miejsca, a panel budynku pokazuje jego stan i kto gasi.

## 7. Gospodarka w skrócie

- **Ludzie** rodzą się w chatach (zamek mieści kilku). Każdy jest tragarzem, budowniczym, pracownikiem albo
  rekrutem. Głód: produkcja zwalnia, podatki ustają, morale spada.
- **Tragarze** noszą wszystko: surowce do warsztatów i na budowy, towary do zamku, jedzenie do chat.
  Przy zamku oddają i biorą towar na **10 stanowiskach wokół murów** (od strony, z której przychodzą);
  bezczynni czekają rozproszeni na placu. Transport: na plecach → **taczka** → **wóz konny**. Taczki trzymają
  odstęp jedna za drugą.
- **Drogi** przyspieszają ludzi; ludzie sami je wybierają. **Skład** to drugi magazyn — tragarze idą do
  najbliższego.
- **Zamówienia i priorytety** sterują, co się robi i co się nosi najpierw (§7.1–7.3).
- **Pola**: zagroda obsiewa 4/8/12 pasków (poziomy 1–3; 4 i 5 tyle co 3) jeden po drugim, więc stoją w różnych fazach. Winnica
  podobnie. **Leśnik** sadzi przy pniach; drwal tnie tylko dorosłe drzewa.
- **Targ** ratuje zatkany łańcuch, ale po złym kursie; każdy poziom targu zbliża cenę kupna do ceny sprzedaży.
- **Każde ulepszenie coś daje:** warsztaty szybciej, domy więcej ludzi, pola, wyższe jednostki, a także targ (kurs),
  kaplica i katedra (morale), studnia (zasięg), wieża (miejsca i zasięg), ratusz (złoto), manufaktura (tempo), skład
  (szybsze ładowanie, tragarze chętniej do niego chodzą); RULES §12. Panel budynku pisze nad przyciskiem **Ulepsz**, co da
  **następny poziom** (np. „sprzedaż 60 % → 68 %, kupno 160 % → 145 % wartości · wytrzymałość 300 → 600”).
  To samo jest w podpowiedzi przycisku. Gdy następny poziom czeka na zamek (poziomy 4–5 budynków i wyższe koszary),
  wiersz kończy się na czerwono „— wymaga zamku poziomu N”, a przycisk jest wyszarzony.
- Pełne liczby: [ECONOMY.md](ECONOMY.md), [BUILDINGS.md](BUILDINGS.md).

### 7.1 Zamówienia towarów i uzbrojenia

- **Warsztaty uzbrojenia gracza stoją, dopóki czegoś nie zamówisz.** Dotyczy to broni, łuków, zbroi
  skórzanych, kolczug, koni, muszkietów i prochu (rusznikarnia i prochownia też): w zakładce Produkcja mają zamówienie 0. Komputer pracuje bez limitu.
- **Zamówienie towaru** (Produkcja, kolumna „zamówione”): **−** i **+** zmieniają je o 12 sztuk (konie o 4),
  środkowy przycisk przełącza na **∞** (bez limitu). Warsztat robi, aż zamówienie spadnie do zera, i staje ze stanem
  „Zamówienie wykonane — czeka na następne”. Każda zrobiona sztuka zmniejsza zamówienie.
- **Zamówienie pociąga za sobą łańcuch.** Zamówione 36 kolczug „chce” 72 sztuk żelaza, więc huta pracuje
  dalej, choć samo żelazo ma zamówienie 0; podobnie ruda dla huty. Łańcuch rusza sam od zamówionego wyrobu.
- **Zamów uzbrojenie** (Werbunek): karta dla każdego rodzaju wojska, który miasto może dziś wystawić. Na górze
  znak i nazwa, pod spodem ikony sprzętu (broń, zbroja, kolczuga, łuk, koń, muszkiet, proch) z tym, co jest teraz
  zamówione. Każde kliknięcie karty dodaje sprzęt na jeden oddział (np. pikinierzy: 12 broni i 12 zbroi
  skórzanych) i liczniki pod nią rosną. Towar ustawiony na ∞ zostaje bez limitu. Drewno i złoto nie są zamawiane.
- **Wstrzymaj / Wznów** w panelu budynku zatrzymuje jeden warsztat niezależnie od zamówień.

### 7.2 Werbunek i kolejka szkolenia

1. Klik w jednostkę (Werbunek, panel koszar albo ludwisarni). Złoto i cały sprzęt oddziału (np. 12 broni)
   **schodzą z zamku od razu**; bez nich przycisk jest wyszarzony.
2. Rozkaz trafia do **kolejki szkolenia**: najwyżej **3 oddziały naraz**. Kolejka liczy się do limitu wojska
   (żołnierze w polu, w wieżach i w kolejce nie mogą przekroczyć 100, w kampanii 200).
3. **Rekruci idą z miasta** (wolni tragarze i budowniczowie; kilku zawsze zostaje) do koszar, milicja do
   zamku, załogi dział do ludwisarni. W panelu: „W szkoleniu: Pikinierzy, Łucznicy — 5 rekrutów w drodze”.
4. Gdy wszyscy doszli, oddział **szkoli się kilka–kilkanaście sekund** („(8 s)”) i staje przy budynku.
   Kolejka idzie po kolei.
5. Przycisk jest wyszarzony z powodem: za niski poziom koszar lub ludwisarni, za mało wolnych ludzi, pełna
   armia, pełna kolejka, brak złota albo sprzętu.

**Uzupełnij** działa tak samo, tylko dla ludzi brakujących w oddziale: koszt za każdego nowego, ludzie idą
z miasta, oddział czeka przy koszarach („czeka na uzupełnienie”). **Przezbrój**: oddział przy koszarach płaci
różnicę sprzętu i po kilku sekundach zmienia rodzaj („przezbraja się → Miecznicy (6 s)”).

### 7.3 Priorytety

- **Priorytet towaru** (Produkcja, kolumna „priorytet”, ▲ · ▼): mówi **tragarzom**, co nosić najpierw.
  ▲ to towar wybierany przed innymi zadaniami, ▼ — gdy nie ma nic pilniejszego. Kliknięcie przełącza
  · → ▲ → ▼ → ·. Przydaje się, gdy np. budowa czeka na kamień albo armia na broń leżącą przy kuźni.
- **Priorytet rodzaju warsztatu** (Budynki, ▲ · ▼): mówi, **który warsztat pierwszy dostaje surowiec**, gdy
  kilka chce tego samego (np. żelazo: kuźnia przed płatnerzem).
- Bez ustawienia tragarze kierują się pilnością: najpierw jedzenie dla głodnych chat i warsztat, któremu
  surowca brakuje zupełnie, potem budowy, potem odbiór pełnych podwórzy.

### 7.4 Inne kolejki

- **Kolejka rozkazów oddziału** (Shift + prawy przycisk): do 12 rozkazów (marsze, ataki, szturmy)
  wykonywanych po kolei; zwykły rozkaz bez Shift kasuje kolejkę. Kolejne miejsca widać na mapie.
- **Kolejka na przeprawie** (bród, grobla, brama): jeden oddział strony naraz, najbliższy następny, najwyżej
  30 s czekania (§6.5).
- **Taczki i wozy** trzymają odstęp na drodze; przy zamku rozkładają się na 10 stanowisk.
- **Budowy**: budowniczowie idą tam, gdzie leży dostarczony materiał; budowa rośnie tylko tak, jak pozwala
  drewno i kamień na placu („Budowa: 40% · drewno/kamień 12/30”).

### 7.5 Ulepszanie budynków

- **Jak:** klik w budynek → **Ulepsz** (w przycisku koszt następnego poziomu; brakujące towary na czerwono).
  Każdy budynek ma 3 poziomy średniowiecza i 2 poziomy kolejnych epok (4 i 5, §7.6); na najwyższym zamiast
  przycisku jest napis „Najwyższy poziom”. Na dotyku tak samo.
- **Koszt:** poziom 2 kosztuje 1,5 ×, poziom 3 — 2,5 ×, poziom 4 — 3,5 ×, poziom 5 — 5 × ceny budowy (każdy towar). Od poziomu 2 połowa drewna
  przychodzi jako **deski**, więc do ulepszeń potrzebny jest tartak.
- **Przebieg:** złoto schodzi od razu, a drewno, deski i kamień tragarze niosą na plac jak na nową budowę.
  Budowniczowie pracują około 15 s, gdy materiał jest na miejscu; panel pokazuje „Budowa: x% · materiał
  dostarczony/potrzebny”, a budynek ma rusztowanie. **W tym czasie budynek nie pracuje.** Koszary i ludwisarnia
  szkolą wtedy dalej na starym poziomie. Nowy poziom widać od razu w nagłówku, działa po ukończeniu.
- **Warunki:** koszary nie mogą być wyżej niż pozwala zamek (zamek poziomu N → koszary do poziomu N); inne
  budynki do poziomu 3 bez warunków, poziom 4 i 5 dopiero przy zamku 4 i 5 (nowa epoka).

**Co daje poziom:**

| Budynek | Poziom 1 | Poziom 2 | Poziom 3 | Poziom 4 | Poziom 5 |
|---|---|---|---|---|---|
| warsztaty i zbieracze (tempo cyklu) | × 1 | × 1,6 | × 2,3 | × 2,9 | × 3,5 |
| chata (mieszkańców) | 8 | 12 | 16 | 20 | 24 |
| zagroda, winnica (obrabianych pasków pola) | 4 | 8 | 12 | 12 | 12 |
| koszary (milicja szkoli się przy zamku, bez koszar) | pikinierzy, łucznicy | + miecznicy, lancknechci, kusznicy, lekka jazda | + rycerze | + muszkieterowie, kirasjerzy, dragoni | + piechota liniowa, strzelcy, huzarzy |
| ludwisarnia | armata | + moździerz | — | + falkonety, kolubryny | + działa konne, armaty polowe |
| targ (sprzedaż / kupno, % wartości) | 60 / 160 | 68 / 145 | 76 / 132 | 82 / 122 | 88 / 114 |
| kaplica (morale wszystkich oddziałów) | +6 | +8 | +10 | +12 | +14 |
| studnia (zasięg do chat) | 40 m | 50 m | 60 m | 70 m | 80 m |
| skład (ładowanie / przyciąganie tragarzy) | 1× / 0 m | −15 % / +10 m | −30 % / +20 m | −45 % / +30 m | −60 % / +40 m |
| wieża (strzelców / zasięg ponad ziemię) | 4 / +12 m | 5 / +16 m | 6 / +20 m | 7 / +24 m | 8 / +28 m |
| katedra (morale) | +8 | +10 | +12 | +14 | +16 |
| ratusz (złota więcej) / manufaktura (tempo warsztatów) | 25 % / 20 % | 30 % / 25 % | 35 % / 30 % | 40 % / 35 % | 45 % / 40 % |
| każdy budynek (wytrzymałość) | × 1 | × 2 | × 3 | × 4 | × 5 |

Liczy się najlepsza kaplica i najlepszy targ miasta. Liczby generowane z konfiguracji: [BUILDINGS.md](BUILDINGS.md) i
[RULES.md](RULES.md) §12.

Wyższy poziom ma też własny model (większy, z dodatkowymi detalami). Zagroda i winnica dostają więcej pasków tylko wtedy, gdy za budynkiem jest na nie miejsce (panel
pokazuje „Pola: obrabiane/wszystkie”). Dokładne receptury i ile czego daje każdy poziom: [BUILDINGS.md](BUILDINGS.md).

**Inne ulepszenia** (w panelu zamku i w zakładce Produkcja): **zamek** (poziomy 2–5: zasięg budowy,
wytrzymałość, szybsze strzały, wyższe koszary, nowy wygląd; 60 s, wejście w epokę 3 i 4 min, §4.6, §7.6) i **transport** (wózki ręczne, potem wozy konne,
§4.3).

**Rozbierz** oddaje połowę ceny budowy. Komputer też ulepsza swoje budynki, tym wyżej, im dłużej trwa wojna.

### 7.6 Epoki

Cała dotychczasowa gra to **epoka 1 (średniowiecze)**: zamek 1–3, budynki 1–3. Podniesienie zamku na
**poziom 4** otwiera **wczesną nowożytność**, na **poziom 5** — **XIX wiek**. Każde wejście w epokę trwa
dłużej (3 i 4 minuty) i kosztuje dużo: zamek 4 — 1200 zł, 200 desek, 400 kamienia, 40 żelaza; zamek 5 —
2200 zł, 300 desek, 600 kamienia, 120 żelaza. Nazwa epoki jest w nagłówku panelu zamku.

| Epoka | Zamek | Budynki | Jednostki (koszary; działa — ludwisarnia) | Wielka budowla (jedna na miasto) |
|---|---|---|---|---|
| Średniowiecze | 1–3 | poziomy 1–3 | milicja … rycerze (1–3); armaty i moździerz | **Katedra** (od zamku 3): +8 morale wszystkim oddziałom, domy zapełniają się o ¼ szybciej |
| Wczesna nowożytność | 4 | poziom 4: dachówka, bielony tynk; **rusznikarnia** (żelazo + drewno → muszkiet), **prochownia** (2 drewna + kamień → 2 prochu) | muszkieterowie, kirasjerzy, dragoni (4); falkonety i kolubryny (ludwisarnia 4) | **Ratusz**: miasto płaci o 25% więcej złota |
| XIX wiek | 5 | poziom 5: kamień, szary łupek, malowane belki | piechota liniowa, strzelcy, huzarzy (5); działa konne i armaty polowe (ludwisarnia 5) | **Manufaktura**: każdy warsztat o 20% szybciej |

- **Artyleria**: w każdej epoce dwa działa — lżejsze i tańsze, szybsze w marszu, i cięższe, droższe, o większym
  zasięgu: armaty (120 m) i moździerz (150 m); falkonety (110 m) i kolubryny (170 m); działa konne (140 m) i armaty
  polowe (210 m). Działa epok lane w ludwisarni na poziomie 4 i 5; proch na każdy strzał. Lżejsze działo szybciej
  się zaprzęga i obraca (działa konne 5 s, falkonety 6 s), a cięższe wolniej (kolubryny 15 s, moździerz 20 s); §6.8.
- **Broń palna** (muszkieterowie, dragoni, piechota liniowa, strzelcy): kula przebija zbroję (75–85%), leci
  szybko i płasko, ale ładowanie trwa 14–20 s, a muszkiet strzela szeroko (strzelcy — celnie na 130 m). Każdy
  strzał to błysk, huk i dym nad szeregiem. Uzbrojenie przy werbunku: muszkiet i proch (zbroja skórzana dla
  epoki 2; epoka 3 bez zbroi — mundur).
- **Poziom 4 i 5 budynku** pracuje szybciej (× 2,9 i × 3,5), chata mieści 20 i 24 osoby, kosztuje 3,5 i 5 ×
  ceny budowy. Wygląd: ten sam budynek w materiałach epoki (do czasu własnych modeli).
- **Przezbrajanie przez epoki** (§6.7): każda piechota średniowiecza (od milicji) → muszkieterowie (koszary 4) →
  piechota liniowa albo strzelcy (koszary 5); łucznicy i kusznicy prosto też w strzelców; lekka jazda → dragoni,
  huzarzy; rycerze → kirasjerzy, huzarzy; kirasjerzy i dragoni → huzarzy. Komputer w nowej epoce przezbraja swoje
  stare oddziały w spokojnych chwilach, jeden naraz, gdy ma broń.
- **Komputer** wchodzi w kolejne epoki po 50. minucie, gdy ma zbudowany plan średniowieczny i złoto w zapasie;
  wtedy stawia katedrę, rusznikarnię, prochownię, ratusz i manufakturę, podnosi koszary i werbuje nowe wojska.
- **Modele zastępcze** (stan i lista potrzebnych modeli: [AGES.md](AGES.md)): nowe jednostki chodzą na modelach średniowiecznych (piechota z bronią palną na kuszniku,
  który celuje jak z karabinu; kirasjerzy jak rycerze; dragoni i huzarzy jak lekka jazda), a rusznikarnia,
  prochownia i wielkie budowle mają bryły z kodu — do czasu własnych modeli.

---

## 8. Animacje

### 8.1 Mieszkańcy (czterech mężczyzn i trzy kobiety, te same ruchy; Mixamo)

| Co robi | Ruch |
|---|---|
| idzie | marsz |
| idzie z towarem / z taczką / z wozem | marsz ze skrzynią (ręce przed sobą); taczka przechylona w dłoniach, ładunek w skrzyni; przy wozie idzie animowany koń |
| stoi | postój; z towarem — postój ze skrzynią |
| buduje | uderzenia młotem |
| rybak | połów |
| drwal | rąbanie |
| zagroda, winnica | żniwa |
| kamieniołom, kopalnia | kopanie |
| pozostałe warsztaty | podnoszenie i odkładanie na zmianę |
| huta, kuźnia, płatnerz | kowal z własną animacją pracy, każdy w innej fazie |

Każda osoba jest w innej fazie ruchu, więc tłum nie porusza się jak jeden. Świnie w chlewie, konie przy stajni
i przy wozach chodzą i skubią trawę.

### 8.2 Żołnierze

Postój (każdy w innej fazie), marsz i bieg (dopasowane do prędkości, bez ślizgania stóp), cios (miecz:
cięcie; pika (pikinierzy, lancknechci) i milicja: pchnięcie), zastawa tarczą (postawa
„Tarcze”), broń wysunięta (ściana pik, gotowość do walki), trafienie, dwie różne śmierci. Łucznik: naciąganie
przed strzałem i łuk w spoczynku; kusznik: podniesienie do strzału i opuszczenie. Jazda: koń (postój, stęp,
galop, skubanie trawy, upadek) z jeźdźcem w siodle. Strzały i bełty lecą łukiem i wbijają się w ziemię.

### 8.3 Machiny, budynki, świat

Armata i moździerz: odrzut, dym, huk z opóźnieniem dźwięku z odległości. Budynki rosną etapami (fundament,
ściany warstwami w rusztowaniu, dach); młyn obraca skrzydłami przy pracy; z kominów idzie dym; bramy otwierają
skrzydła. Ruiny mają ułamane, okopcone mury; wyłom w murze to gruz. Pola zmieniają się od świeżego wysiewu do
złotego zboża; ryby wiszą u rybaka.

### 8.4 Dźwięk

Z nagrań (Kenney, CC0): szczęk broni, uderzenia w zbroję, ciosy i upadki, pękający kamień (kula, kruszony mur),
świst strzały, budowa, kliknięcia, odmowa. Z kodu: huk działa pod nagranym trzaskiem, rogi (wypad, zagon,
odsiecz, ucieczka) i fanfara jak instrument dęty w pogłosie sali. Każdy dźwięk ma głośność i opóźnienie
zależne od odległości od kamery. Gdy w mieście wybucha pożar, bije dzwon.

**Odgłosy okolicy** (z kodu, `src/ui/ambience.ts`) zależą od tego, na co patrzy kamera i z jak wysoka: wiatr
(z wysoka i w wichurę głośniejszy), deszcz, woda przy brzegu, ptaki za dnia (w lesie więcej, w deszczu żadnych),
świerszcze i sowa w nocy, młot kowala i pobijak tam, gdzie ludzie pracują, trzask ognia przy pożarze.

**Muzyka** (z kodu, `src/ui/music.ts`): cztery własne utwory w dawnych skalach kościelnych na lutnię, flet, burdon,
róg i bęben. Dwa na dzień, jeden na noc, jeden na bitwę. Między utworami grajkowie odpoczywają 25–60 s, żeby było
słychać okolicę. Gdy walczą co najmniej dwa oddziały gracza, po około sekundzie wchodzi muzyka bitewna, a po
walce zapada cisza. Gdy karta przeglądarki jest schowana, wszystko milknie.

---

## 9. Komputer

W potyczce komputer buduje miasto według tego samego planisty co gracz (kwartały na siatce 16 m, ulice od
skrzyżowania do skrzyżowania, kładzione po kolei, gdy ma kamień ponad zapas; budynki spoza siatki trzyma z dala
od ulic i łączy z nimi polnymi drogami), werbuje, przezbraja milicję, obsadza wieże, handluje na targu, gdy brakuje złota, i atakuje falami
(wielkość i czas zależą od poziomu i charakteru). W walce dobiera cele (kontry), stawia ścianę pik na jazdę
i tarcze pod ostrzałem.

## 10. Kampania

Lista misji w menu: numer, tytuł, gwiazdki (☆ puste), „najpierw wygraj poprzednią” albo „wkrótce”; pod spodem
odprawa wybranej misji. Do następnej misji idzie najwyżej 8 najsilniejszych oddziałów (z doświadczeniem)
i połowa złota (do 800); postęp zapisuje się na urządzeniu.

| Misja | Mapa | Cel | Druga gwiazdka |
|---|---|---|---|
| 1. Trybut | Przeprawa | zapłać trybut w 30 min (albo odeprzyj 200 najeźdźców) | 4 oddziały przy zapłacie (obrona: do 3 gwiazdek za ocalałych) |
| 2. Obóz za rzeką | Przeprawa | nie zostaje żaden oddział wroga | straty poniżej 30% |
| 3. Odbicie osady | Dolina | 20 s na rynku wsi bez wroga w 30 m | przed odsieczą (12. min) |
| 4. Odbudowa i wielka armia | Dolina | 160 ludzi w 10 oddziałach i zamek 3; 6 ruin do odbudowy za pół ceny | wróg nie zburzy budynku |
| 5. Twierdza | Twierdza | rozbić gwardię na dziedzińcu | wyłom w 10 min, żadne działo nie stracone |
| 6. Bastion | Twierdza (epoka 2) | rozbić gwardię kirasjerów w wewnętrznym dziedzińcu | wyłom w 10 min, żadne działo nie stracone |

Szczegóły i pomiary: [CAMPAIGN.md](CAMPAIGN.md).

## 11. Zapis, offline, urządzenia

Jeden zapis gry w przeglądarce (menu → Zapisz grę; w menu głównym → Wczytaj grę). Gra działa offline, gdy
cała jest już na urządzeniu (ok. 100 MB): pod tytułem w menu głównym widać „Offline: pobieranie … %”, a potem
„Offline: gotowe”. Przy pierwszym uruchomieniu zostaw grę otwartą z internetem do napisu „gotowe”; przerwane
pobieranie dokończy się samo, gdy wróci internet (zainstaluj z przeglądarki albo „Do ekranu początkowego” na iPadzie); nowa wersja
pobiera się w tle i włącza przy następnym uruchomieniu albo od razu z paska „Uruchom teraz”. Na słabym
tablecie wybierz grafikę „Bardzo niska”. Gdy coś pójdzie źle, przy następnym uruchomieniu pojawia się przycisk
„Błędy z poprzedniego uruchomienia” z tekstem do skopiowania.

**Windows (`Marchland.exe`):** cała gra jest w pliku (ok. 150 MB), więc działa bez internetu od pierwszego uruchomienia. Startuje na pełnym
ekranie, na mocniejszej z dwóch kart graficznych. Z internetem sama pobiera nową wersję (tylko zmienione pliki) i włącza ją przy następnym
uruchomieniu. Zapis i ustawienia z wcześniejszego `Marchland.exe` zostają. Plik nie jest podpisany: Windows przy pierwszym razie pyta
(*Więcej informacji* → *Uruchom mimo to*).

## 12. Zastosowane techniki — gdzie są opisane

| Temat | PLAYBOOK |
|---|---|
| architektura (symulacja deterministyczna, widok, polecenia) | §1 |
| renderer WebGPU/WebGL2, światło, cienie, presety, regulator klatek | §2 |
| teren z funkcji, powierzchnie ze skanów, las, trawa, woda | §3 |
| postacie z Mixamo, wypiekanie ruchu, skinning setek postaci na GPU | §4.1–4.4 |
| mieszkańcy, taczka, kowale | §4.5 |
| ruch wojska: trasy, kolumna po śladzie, kolejka na przeprawach, front przeciągnięciem, gesty dotyku | §4.6 |
| kampania: scenariusze, osada, ruiny, twierdza, stanowiska przy zamku, dźwięk | §4.7 |
| budynki z Blendera, etapy budowy, mury pod dowolnym kątem | §5 |
| skąd assety i na jakich licencjach | §6 i [ASSETS.md](ASSETS.md) |
| epoki: stan, wygląd zastępczy, czego szukamy | [AGES.md](AGES.md) |
| co zostało do zrobienia | [PLAN.md](../docs/PLAN.md) |
| pomiary, testy, zrzuty | §7 |
| wydanie: przeglądarka, iPad, Windows, offline | §8 |
| pułapki, na które wpadliśmy | §9 |
