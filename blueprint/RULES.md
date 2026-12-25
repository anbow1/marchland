# Marchland — wszystkie zasady gry

*Plik generowany przez `npm run docs` z `src/config.ts` (tekst w `tools/rulesDoc.ts`). Nie poprawiaj ręcznie.
Ceny i statystyki jednostek: [UNITS.md](UNITS.md); budynki, receptury i ceny: [BUILDINGS.md](BUILDINGS.md);
ludność, jedzenie, transport, pola: [ECONOMY.md](ECONOMY.md); ekran, menu i sterowanie: [MANUAL.md](MANUAL.md);
misje: [CAMPAIGN.md](CAMPAIGN.md).*

## 1. Cel gry i tryby

- **Potyczka:** wygrywa strona, która zburzy zamek przeciwnika (1800 punktów wytrzymałości na poziomie 1,
  więcej na wyższych). Zamek bronią łucznicy na murach: strzelają do wroga w promieniu 55 m co
  1 / 0.75 / 0.5 / 0.4 / 0.3 s (poziom zamku 1 / 2 / 3 / 4 / 5), za 9 obrażeń.
- **Obrona:** 30 min przeciw falom; pierwsza po 7 min, kolejne co
  4 min; fale rosną. Przetrwanie do końca to wygrana, upadek zamku — przegrana.
- **Szybka bitwa:** dwie armie bez miast, kupione za 500 / 900 / 1500 / 3000 złota (wróg ma ×0.8 / ×1 / ×1.25 według
  trudności), najwyżej 16 oddziałów i 200 ludzi.
  W ogromnej oddziały są ×2 liczniejsze i droższe (działa bez zmian), ludzi najwyżej 300, a złoto rośnie z epoką (×1 / ×1.2 / ×1.6); dla wroga te granice też mnoży trudność. Cena to udział ceny werbunku: jazda ×0.62, działa ×0.7, strzelcy
  ×1.7 (konni strzelcy liczą się podwójnie). Przed znakiem oddziały stają od razu tam, gdzie je wyślesz: od 50 do
  170 m od środka pola, do 150 m w bok. Przegrywa strona, w której przez 10 s nic nie stoi w szyku.
- **Samouczek:** kroki od drwala do koszar; bez przeciwnika.
- **Kampania:** sześć misji z własnymi celami (§14).

## 2. Mapa

- Mapa 680 × 680 m. Trzy miejsca zamku; zamek przeciwnika stoi zawsze naprzeciw (ten sam układ obrócony).
- Układy: Otwarte pole, Przeprawa (rzeka z groblą i dwoma brodami), Bór, Dolina, Twierdza (kampania), Trzech panów (mapa 860 m, trzy zamki w trójkącie, każdy z każdym; upadły zamek komputera wypada z gry, wygrywa ostatni).
- **Woda, skała i góry** są nieprzechodnie; w lesie oddziały idą wolniej (piechota ×0.85,
  jazda ×0.6), a strzały trafiają dwa razy rzadziej (×0.5). Wycięty las
  jest zwykłym polem.
- **Wysokość:** strzelcy na wyższym terenie sięgają dalej (do +15 % przy przewadze
  8 m); szarża w dół zboczu (różnica ponad 1.5 m) jest mocniejsza ×1.25,
  cios pod górę słabszy o 1.
- **Punkty do zajęcia** (kopalnia, kamieniołom, wieś): oddział w szyku stoi przy punkcie (do 16 m)
  przez 20 s, a w promieniu 30 m nie ma wroga — punkt przechodzi na jego stronę i daje co minutę:
  bogata kopalnia — 8 ruda żelaza; kamieniołom w polu — 10 kamień; wieś — 15 złoto, 6 zboże.
  Punkt zostaje przy właścicielu, aż zajmie go przeciwnik; dwie strony naraz — nikt nie zyskuje.
- **Władza nad ziemiami** (potyczka z celem „Zamek lub ziemie”): strona z co najmniej 2 punktami włada; łącznie
  12 min władzy wygrywa grę. Wszystkie punkty: zegar biegnie 2× szybciej. Komputer odpowiada wojskiem
  z domu, gdy wróg ma 25% tego czasu.
- **Pogoda** (potyczka, obrona, szybka bitwa; kampania i samouczek zawsze pogodnie), ta sama dla obu stron. „Zmienna”: pierwsza
  zmiana po 4–7 min (w szybkiej bitwie do 3 min), niepogoda trwa 2.5–4.5 min, potem 5–9 min spokoju; nadchodzi i mija przez 40 s.
  - *Deszcz:* zasięg łuków i kusz ×0.85, rozrzut ×1.25, ładowanie broni palnej i dział ×1.5; poza drogami piechota ×0.88,
    konnica ×0.8, działa i machiny ×0.65 prędkości; premia szarży ×0.6.
  - *Mgła:* zasięg ×0.6 (działa ×0.75), rozrzut ×1.2.
  - *Wichura:* rozrzut łuków i kusz ×1.7, zasięg z wiatrem i pod wiatr ±15%, wiatraki ×1.35. Kule nie dbają o wiatr.
- **Karawana kupców** (potyczka i obrona, gdy „Wydarzenia” są włączone): pierwsza po 5–7 min, następna 4–7 min po
  odjeździe poprzedniej. 3 wozy (1.9 m/s) jadą od punktu do punktu, przy każdym stoją 25 s. Oddział w szyku do 12 m od nich
  przez 5 s, bez wroga do 26 m, bierze je pod straż: skręcają do jego zamku i tam oddają ładunek (140 złota i jeden towar, po
  40 min gry dwa razy tyle). Wróg może je tak samo odbić. Gdy obie strony są obok, wozy stoją. Komputer wysyła wolny oddział im naprzeciw.
- **Wydarzenia** (te same u wszystkich naraz, co 3–6 min, nigdy to samo dwa razy z rzędu): urodzaj (uprawy ×2), jarmark (sprzedaż ×1.25,
  kupno ×0.75, kupno nigdy tańsze od sprzedaży), wędrowni mistrzowie (warsztaty ×1.35), zaraza (warsztaty ×0.75, nikt się nie wprowadza), po
  90–120 s; ochotnicy (oddział pospolitego ruszenia za darmo); susza (po 8 min gry: płonie jeden dach, nigdy jedyny budynek swojego rodzaju).

## 3. Miasto (skrót; szczegóły w ECONOMY.md i BUILDINGS.md)

- Każdy towar ktoś niesie: tragarze noszą surowce do warsztatów i na budowy, wyroby do zamku (i składów), jedzenie
  do chat. Przy zamku oddają towar na 10 stanowiskach wokół murów; taczki i wozy trzymają odstęp
  (2.6 m / 5.5 m), czekając najwyżej 4 s.
- Budynek stoi w zasięgu zamku (280 m na poziomie 1, dalej na wyższych), na suchym, równym
  terenie, nie bliżej niż 90 m od zamku wroga. Drwal przy lesie, kamieniołom i kopalnia przy
  złożu, rybak nad wodą, zagroda i winnica z ziemią za sobą (rezerwowaną od razu pod wszystkie poziomy).
- **Epoka na start** (potyczka): 1 — zamek 1, 2 — zamek 4, 3 — zamek 5. W epoce 2 i 3 każde miasto
  zaczyna z zamkiem tej epoki, gotowymi koszarami tego poziomu i zapasem: epoka 2 — 1500 złoto, 300 drewno, 200 deski, 400 kamień, 60 żelazo, 60 zboże, 40 chleb, 24 muszkiety, 48 proch; epoka 3 — 2200 złoto, 400 drewno, 300 deski, 600 kamień, 120 żelazo, 80 zboże, 60 chleb, 36 muszkiety, 72 proch.
  Komputer od razu stawia rusznikarnię i prochownię i werbuje wojska epoki.
- Zamek: poziomy 1–5 (rozbudowa 60 / 60 / 180 / 240 s na poziom 2–5; 4 i 5 to nowe epoki): zasięg budowy 280 / 330 / 380 / 420 / 460 m, wytrzymałość
  1800 / 2600 / 3600 / 4800 / 6000, koszary do poziomu 1 / 2 / 3 / 4 / 5.
- Głód (brak racji): produkcja zwalnia, podatki ustają, a górna granica morale wojska spada o
  25. Żołnierz zjada 0.25 racji na minutę.

## 4. Wojsko: werbunek i utrzymanie

- Limit: 100 żołnierzy na stronę (w kampanii 200); liczą się żołnierze w polu, w wieżach i w
  kolejce. Kolejka szkolenia: najwyżej 3 oddziały.
- Werbunek zabiera wolnych mieszkańców; złoto i sprzęt schodzą z zamku od razu. Koszary poziomu N szkolą jednostki
  do poziomu N; milicja szkoli się przy zamku, działa w ludwisarni.
- **Milicja** to straż domowa: słucha rozkazów tylko do 115 m od własnego zamku i nie atakuje budynków;
  przezbrojona staje się zwykłym wojskiem.
- **Żołd:** 0.2 złota na żołnierza na minutę, pobierany ze skarbca. Gdy zaległość przekroczy minutowy żołd
  (co najmniej 3), wojsko jest nieopłacone: górna granica morale spada o 15, dopóki zaległość nie
  zostanie spłacona.
- **Łup:** za każdego zabitego wroga do skarbca wpada jego „cena głowy” (kolumna w UNITS.md).
- **Uzupełnianie:** oddział stojący do 40 m od koszar (milicja — od zamku), 5 s bez walki, dostaje brakujących
  ludzi za złoto i sprzęt; nowi rozwadniają doświadczenie, a poległego kapitana zastępuje jeden z nich.
- **Przezbrajanie:** do 40 m od koszar, 20 s; płaci się różnicę sprzętu. Drogi: milicja z tarczami → pikinierzy, łucznicy, miecznicy, lancknechci, kusznicy, muszkieterowie, piechota liniowa, strzelcy; pikinierzy → lancknechci, miecznicy, muszkieterowie, piechota liniowa; łucznicy → kusznicy, muszkieterowie, strzelcy; miecznicy → lancknechci, muszkieterowie, piechota liniowa; lancknechci → miecznicy, muszkieterowie, piechota liniowa; kusznicy → muszkieterowie, strzelcy; lekka jazda → rycerze, dragoni, huzarzy; rycerze → kirasjerzy, huzarzy; muszkieterowie → piechota liniowa, strzelcy; kirasjerzy → huzarzy; dragoni → huzarzy; piechota liniowa → strzelcy; strzelcy → piechota liniowa.
- **Łączenie** (kampania): dwa oddziały tego samego rodzaju, do 30 m od siebie, 5 s bez walki; ludzie
  przechodzą do liczniejszego, do 20; doświadczenie i morale — średnia ważona.

## 5. Ruch

- Oddział ma „kotwicę” (czoło) i miejsca w szyku; żołnierze idą do swoich miejsc nieco szybciej niż oddział
  (×1.3). Gdy ludzie zostają w tyle średnio o ponad 2.5 m, oddział zwalnia do 35 % tempa (działo nie: obsługa idzie przy nim).
  Gdy zostają w tyle średnio o ponad 30 m (albo o ponad 8 m z murem lub wodą między nimi
  a oddziałem) przez 5 s i nie walczą, oddział wraca do nich i szuka drogi od nowa (np. przez bramę, w kolumnie).
- Marsz i bieg: tempo jednostki (UNITS.md); bieg męczy (§8). Do ataku podchodzi się biegiem w ostatnich 55 m.
- Woda, skała, cudze mury: oddział sam szuka drogi (bród, grobla, brama własnej strony) i idzie kolumną po
  3, trzymając się śladu czoła; rozwija się po przejściu ostatniego szeregu. Przez jedną przeprawę idzie naraz
  jeden oddział strony; najdłuższe czekanie 30 s.
- Żołnierz walczy z wrogiem w promieniu 5 m od siebie (przy rozkazie ataku 7 m), ale nie odchodzi dalej
  niż 8 m od swojego miejsca. W marszu i strzelcy w trakcie ostrzału bronią się tylko przed wrogiem bliżej niż
  2.5 m.

## 6. Walka wręcz

Każdy żołnierz zadaje cios co tyle sekund, ile podaje jednostka (±15 %), gdy przeciwnik jest w zasięgu jego broni.

**Szansa trafienia** = 0.22 + 0.025 × (atak − obrona) + premia kierunku, ograniczona do
10 %–90 %.

- **Atak** = atak jednostki − 3 × zmęczenie (0–1) + 1 za każdy stopień doświadczenia
  − 1 bez kapitana; przeciw jeździe + premia przeciw jeździe (×2 w ścianie pik); w szarży + premia
  szarży; za tarczami (postawa) − 3; cios pod górę − 1.
- **Obrona** = obrona jednostki − 3 × zmęczenie + 1 za stopień; szyk luźny − 2, klin
  − 1.5; ściana pik od przodu + 3; mała tarcza od przodu (milicja z tarczami +1, pikinierzy +1.5, miecznicy +1.5, lancknechci +2, lekka jazda +1, rycerze +1.5);
  oddział uciekający broni się ×0.5.
- **Kierunek ciosu** względem frontu celu: z przodu — bez premii; z boku + 0.15 do szansy (i −0.5
  morale celu za trafienie); od tyłu + 0.3 (−1 morale); w uciekającego + 0.2.
- **Obrażenia** = obrażenia jednostki × (1 − pancerz celu) × losowo 80 %–120 %; w szarży
  ×1.5. Żołnierz ginie, gdy jego życie spadnie do zera.

**Szarża** (milicja z tarczami, pikinierzy, miecznicy, lancknechci, lekka jazda, rycerze, kirasjerzy, dragoni, piechota liniowa, huzarzy): pierwszy cios oddziału, który w ostatnich 1.5 s biegł z co najmniej
70 % prędkości biegu (i od 2 s nie zadał ciosu). Przez 4 s ciosy mają premię szarży do ataku i
obrażenia ×1.5, a cel traci morale o „wstrząs szarży” jednostki. Klin jazdy: ×1.6. Szarża w czoło
**ściany pik** nie działa wcale; w czoło stojących włóczni (pikinierzy, lancknechci, piechota liniowa, w miejscu, przodem) — tylko 25 %.

## 7. Ostrzał

- Strzelcy (łucznicy, kusznicy, armaty, moździerze, załogi wież, łucznicy zamku) strzelają z miejsca w zasięgu
  (UNITS.md), co swój czas przeładowania. Pocisk leci torem balistycznym; rozrzut celowania 2.2 m na pełnym
  zasięgu (moździerz ×3), do jednej trzeciej z bliska; trafia człowieka stojącego do 0.9 m od miejsca upadku.
- **Szansa trafienia** = 0.75 × (szyk luźny ×0.5) × (1 + 0.12 za stopień strzelca) × (las
  ×0.5) × (1 − blok tarczą).
- **Blok tarczą:** jednostki z tarczą zatrzymują część pocisków (milicja z tarczami 20 %, pikinierzy 35 %, miecznicy 40 %, lancknechci 45 %, kusznicy 30 %); w postawie „Tarcze”
  dwa razy więcej, najwyżej 85 %, ale oddział idzie ×0.55 i bije słabiej.
- **Obrażenia** = obrażenia pocisku × (1 − pancerz × (1 − przebicie)); przebicie zależy od broni (kusza i działa
  przebijają lepiej). Każde trafienie strzałą: −0.6 morale.
- **Salwy szeregami:** piechota z bronią palną (muszkieterowie, piechota liniowa, strzelcy) strzela szereg po szeregu:
  pierwszy szereg daje ognia razem, następny 4 s później, każdy znów po pełnym przeładowaniu. Salwa wstrząsa
  ostrzeliwanym oddziałem, trafi czy nie: −0.5 morale za każdą kulę. Dragoni strzelają z siodła każdy osobno.
- **Kula armatnia** toczy się 12 m przez szeregi: trafia 75 % ludzi na swojej drodze, najwyżej
  4, z obrażeniami malejącymi do połowy; każdy trafiony oddział −1.8 morale.
- **Moździerz** strzela stromo nad murami (najmniej 40 m), bardzo niecelnie; kula rani wszystkich w promieniu
  3.5 m (słabiej dalej od środka), a każdy oddział, w który spadnie, traci 6 morale.
- **Przodek:** działo maszeruje zaprzęgnięte, a strzela odprzęgnięte. Zanim ruszy, obsługa je zaprzęga; po zatrzymaniu
  odprzęga. Każda z tych czynności trwa: armaty 12 s, moździerz 20 s, falkonety 6 s, kolubryny 15 s, działa konne 5 s, armaty polowe 10 s.
  W tym czasie działo stoi i nie strzela. Odprzęgnięte nie rusza się o mniej niż 2 m ani do celu, który ma w zasięgu.
  Działa epok 2–3 ciągną konie (2 przy falkonetach, 4 przy cięższych), a działa średniowieczne ciągnie obsługa.
- **Pole ostrzału:** odprzęgnięte działo strzela tylko w pasie ±15° od swojego kierunku. Do celu spoza
  pasa obsługa obraca je ręcznie, w stopniach na sekundę: armaty 7°/s, moździerz 5°/s, falkonety 17°/s, kolubryny 6°/s, działa konne 17°/s, armaty polowe 10°/s.
  Zaprzęg nawraca szybciej, przed odprzęgnięciem ustawiając działo na cel.

## 8. Zmęczenie

- Rośnie od biegu (piechota wyczerpuje się po 70 s, jazda po 110 s) i od walki (150 s); spada w
  marszu (pełny odpoczynek 180 s) i na postoju (50 s).
- Wyczerpany oddział: atak i obrona −3, bieg wolniejszy o 30 % (proporcjonalnie przy częściowym
  zmęczeniu). Widać to na cienkim pasku pod morale.

## 9. Morale, ucieczka, zbiórka

- **Górna granica morale** = morale jednostki + 8 za stopień − 10 bez kapitana − 25 przy głodzie −
  15 bez żołdu + 6 z kaplicą (+2 na poziom) + 6 w promieniu 45 m od wodza.
- **Wódz armii** jedzie z jednym oddziałem strony (gracz wybiera przyciskiem „Wódz tutaj”; inaczej, gdy strona ma
  3 oddziały, dostaje go najsilniejszy, jazda najpierw); nad tym oddziałem większy sztandar. Gdy oddział wodza
  ucieknie albo zginie, wszystkie oddziały strony tracą od razu 10 morale, a nowy wódz przychodzi po 2 min.
- **Spada:** za każdego poległego 8.5 (dla oddziału 12 ludzi, proporcjonalnie dla innych), cios z boku
  0.5, od tyłu 1, strzała 0.6, kula armatnia 1.8, moździerz 6, szarża (wstrząs
  jednostki), śmierć kapitana 12, ucieczka sąsiedniego oddziału własnej strony w promieniu 35 m
  6.
- **Rośnie:** 1.5/s poza walką (bez kapitana o połowę wolniej), 0.5 za każdego zabitego wroga, 5 gdy
  ucieka wróg w promieniu 35 m.
- **Ucieczka:** morale 0 — oddział ucieka do zamku (zatrzymuje się w promieniu 56 m od niego), nie słucha
  rozkazów, broni się słabo. Gdy w promieniu 22 m nie ma wroga, odzyskuje 4 morale/s i przy 30
  **zbiera się** do szyku.
- **Rozbicie:** oddział, który ma mniej niż 25 % początkowego składu albo ucieka trzeci raz, już się nie zbiera;
  ocaleli wracają do miasta jako mieszkańcy.

## 10. Doświadczenie i kapitan

- Doświadczenie = zabici wrogowie na człowieka. Stopnie: zaprawieni od 0.6, weterani od 1.5. Każdy stopień:
  +1 atak, +1 obrona, +8 górna granica morale, strzelcy +12 % trafień.
- Kapitan to pierwszy człowiek oddziału (machiny go nie mają). Gdy padnie: −12 morale od razu, a do uzupełnienia
  atak −1, górna granica morale −10, odzyskiwanie morale ×0.5.

## 11. Szyki i postawy

| | Działanie |
|---|---|
| Szeregi 2 / 3 / 4 / 6 | piechota: płytszy szyk — szerszy front, więcej ludzi walczy naraz; głębszy — wytrzymalszy, węższy |
| Szyk luźny | odstępy ×1.9: pociski trafiają ×0.5, obrona wręcz −2 |
| Klin (jazda) | szarża ×1.6, obrona −1.5 |
| Tarcze | blok pocisków ×2 (najwyżej 85 %), marsz ×0.55, atak −3 |
| Ściana pik | oddział stoi; od przodu obrona +3, premia przeciw jeździe ×2, szarża w czoło nie działa |
| Strzelanie dowolne / na rozkaz | strzelcy sami wybierają cel w zasięgu / strzelają tylko w wyznaczony |

Komputer sam stawia ścianę pik, gdy wroga jazda podejdzie na 55 m, i podnosi tarcze na 4 s po trafieniu strzałą.

## 12. Mury, bramy, wieże, oblężenie

- **Mur:** 3 kamienia na każde 2 m; komórka muru wytrzymuje 260 (w twierdzy misji 5 ×2). Zatrzymuje
  wszystkich; wróg bije w niego wręcz (20 % obrażeń ciosu) albo z machin (60 %). Pocisk o sile oblężniczej co najmniej
  10 rozbija mur w promieniu 2.5 m od upadku. Rozbita komórka to gruz, przez który się przechodzi (wyłom).
  Taki ciężki pocisk (kula działa, kamień moździerza) zadaje zamkowi 3 × swoje obrażenia oblężnicze; komputer w szturmie
  kieruje działa na zamek, a do oddziałów strzela tylko z bliska (40 m).
- **Brama:** 10 m, 20 drewna i 12 kamienia, wytrzymałość 400; własna strona przechodzi (skrzydła otwierają się,
  gdy ktoś swój jest do 12 m), dla wroga to mur. Stawia się ją w luce własnego muru albo jako osobną budowlę
  w polu (wtedy dochodzi 15 kamienia za jej odcinek muru); R obraca ją o 90°.
- **Drabiny:** oddział piechoty robi je 12 s za 15 drewna i idzie z nimi ×0.85 tempa (ostatnie 45 m biegiem). Stawia je 5 s na
  10 m muru, nie na bramie. Przejdzie po nich każda piechota tej strony (×0.3 tempa), jazda i machiny nie. Jedna drabina
  wytrzymuje 30 s pchania przez jednego człowieka; pcha każdy wróg do 2.6 m, który z nikim nie walczy. Kto spada, traci do 20
  zdrowia. Kilka oddziałów wysłanych w jedno miejsce staje pod murem obok siebie, co 12 m; te bez drabin wchodzą po cudzych. Bez swoich w promieniu 45 m drabiny znikają po 60 s.
- **Taran:** 25 s i 40 drewna, ×0.6 tempa, co najmniej 5 ludzi. Uderza co 2.5 s: bramie zabiera 45, trzem odcinkom
  muru po 26, budynkowi 30. Daszek zatrzymuje 40 % trafień.
- **Obsada muru:** piechota i strzelcy, dwóch na 2 m muru (nie na bramie). Strzelcy sięgają 10 m dalej, trafia ich 40 % strzał, które
  trafiłyby na ziemi, a z dołu od zewnątrz nikt ich nie dosięgnie.
- **Komputer pod zamkniętym murem** staje 70 m przed nim, robi taran i drabiny (do 4 oddziałów piechoty) i dopiero z gotowymi rusza:
  taran pierwszy, reszta, gdy taran ma 42 m do muru. Na własny mur wprowadza do dwóch oddziałów strzelców, gdy wróg jest do 130 m.
- **Wieża:** do 4 strzelców jednego rodzaju (każdy oddział strzelający, nie działa), +1 na każdy poziom
  wieży powyżej pierwszego; strzelają z góry 12 m dalej (+4 m na poziom). Nowi strzelcy innego rodzaju zmieniają
  załogę, która wychodzi przed drzwi. Gdy wieża padnie, załoga ginie razem z nią.
- **Co daje poziom budynku:** warsztaty pracują szybciej (×1 / ×1.6 / ×2.3 / ×2.9 / ×3.5), domy mieszczą więcej ludzi, gospodarstwa
  i winnice uprawiają więcej pól, koszary i ludwisarnia szkolą wyższe jednostki; targ kupuje i sprzedaje bliżej wartości towaru (sprzedaż
  60 % / 68 % / 76 % / 82 % / 88 %, kupno 160 % / 145 % / 132 % / 122 % / 114 % wartości); kaplica daje +2 morale
  na poziom, studnia sięga 10 m dalej na poziom, katedra +2 morale, ratusz +5 % złota,
  manufaktura +5 % szybkości, a przy składzie tragarze ładują i rozładowują o 15 % szybciej i wybierają
  go, jakby był bliżej o 10 m — na każdy poziom powyżej pierwszego. Panel budynku pokazuje, co da następny poziom.
- **Budynki** wróg niszczy wręcz (50 % obrażeń ciosu) albo z machin; zburzony budynek znika (z załogą wieży).
- **Pożar:** budynek uderzony, gdy ma mniej niż 50 % wytrzymałości, zajmuje się ogniem i nikt w nim nie pracuje. Pełny ogień zabiera
  całą wytrzymałość w 160 s i przeskakuje na budynki do 18 m (36 % szans na minutę; z wichurą do 32 m i 2.5× częściej).
  Studnia w zasięgu gasi go w około minutę (wyższy poziom szybciej) i zatrzymuje 60 % iskier; deszcz gasi wszędzie; nikt nie gasi, gdy wróg
  stoi do 14 m od budynku. Wieża, studnia, kaplica, katedra i zamek się nie palą.
- **Naprawa:** budynek zostawiony w spokoju przez 45 s ludzie naprawiają za darmo (od zera do pełna w 7 min).
- Machiny (armata, moździerz) strzelają z miejsca; rozkaz ostrzału muru (prawy klik w mur) trwa, aż powstanie wyłom.

## 13. Komputer (potyczka)

- Buduje miasto planistą (kwartały na siatce), werbuje, przezbraja milicję (najwyżej 2 oddziały straży), obsadza wieże,
  stawia mur na podejściu, sprzedaje nadwyżki na targu poniżej 120 złota, zajmuje punkty co 20 s.
- Atakuje falami: pierwsza fala 36 / 24 / 48 ludzi (łatwy / normalny / trudny), każda kolejna
  o 8 / 12 / 16 więcej; czeka na nią najwyżej 420 / 330 / 260 s. Fala, która straciła 70 %
  ludzi, wraca. Tempo pracy jego miasta ×0.7 / ×1 / ×1.35.
- Charakter: budowniczy — fale ×1.5 ludzi, ×1.35 czasu; najeźdźca — ×0.75 ludzi, ×0.85 czasu i co
  150 s oddział palący budynki na skraju miasta.
- Na wszystko, co podejdzie do jego zamku na 95 m, rzuca całe wojsko.
- **Szyk przed szturmem:** fala staje 115 m przed wrogim zamkiem w linii: piki i piechota wręcz w środku, strzelcy z bronią palną
  po obu ich stronach, jazda (z dragonami) na skrzydłach, działa, łucznicy i kusznicy w drugiej linii.
- **Kontry:** co drugi werbunek odpowiada na to, czego wróg ma najwięcej (gdy to co najmniej 35 % jego ludzi): na jazdę
  piki (w epoce 3 piechota liniowa z bagnetem), na strzelców jazda, na ciężką zbroję kusze, muszkiety albo karabiny.
- **Epoki:** po 50. minucie (albo od startu w epoce) wchodzi w kolejne epoki; na następną odkłada dopiero, gdy ma
  8 oddziałów. Gdy brak muszkietów, kupuje na targu żelazo, a potem to, czego piechocie epoki brakuje na
  oddział (muszkiety, proch, zbroje), zostawiając 320 złota.
- **Obrona w epokach:** tryb Obrona rozpoczęty w epoce 2 albo 3 przysyła fale w uzbrojeniu tej epoki.

## 14. Kampania

- Limit 200 żołnierzy, oddziały dopełniane do 20 przy koszarach i łączenie (§4).
- Do następnej misji idzie najwyżej 8 najsilniejszych oddziałów (z doświadczeniem) i 50 % złota, najwyżej 800.
- Misja 1: trybut (600 złoto, 200 chleb, 40 broń) w 30 min; po terminie atak najeźdźcy; wygrana także, gdy
  wszystkie jego oddziały uciekają 3 min bez przerwy.
- Misja 3: osada jak punkt (§2); odsiecz po 12 min, a gdy zastanie osadę wroga, po 3 min wszyscy idą na miasto.
- Misja 4: 160 ludzi w 10 oddziałach i zamek 3; zagony w 8 min, 16 min, 24 min; ruiny odbudowywane za pół ceny.
- Misja 5: wypad, gdy działo gracza podejdzie na 230 m do bramy (najwyżej co 4 min, wraca po 150 s); koszary
  twierdzy wystawiają oddział co 5 min, dopóki stoją; odsiecz po 15 min; przegrana także po 60 s
  bez żadnego oddziału; gwiazdka za wyłom w 10 min bez straty dział.
- Misja 6 (epoka 2): ta sama twierdza, mury 3 × twardsze od zwykłych, na wieżach po 3 muszkieterów;
  zamek gracza na poziomie 4, oblężenie: 4 działa; reszta zasad jak w misji 5.
