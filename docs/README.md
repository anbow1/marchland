# Marchland — wytyczne gry

Wszystkie ustalenia o grze w jednym miejscu. Dokumenty opisują reguły wersji
rozwijanej na gałęzi `claude/rts-medieval-game-2lrgis`; kod na `main` może być
o krok starszy.

**Wszystko, czego trzeba do zbudowania gry od zera** — zasady, jednostki, budynki, gospodarka, plansze,
epoki, kampania, podręcznik, techniki, kontrakt na modele, źródła i spis zasobów — jest w osobnym katalogu
[`blueprint/`](../blueprint/README.md). Tutaj zostają dokumenty procesu:

| Dokument | Co zawiera | Jak powstaje |
|---|---|---|
| [PLAN.md](PLAN.md) | **pełny plan: co zostało**, co czeka na właściciela (modele, klucz, telefon), kolejność etapów | pisany ręcznie |
| [ROUTINE.md](ROUTINE.md) | prostsze zadania do zrobienia przez słabszy model | pisany ręcznie |
| [`../RESULTS.md`](../RESULTS.md) | dziennik zmian i pomiarów | pisany ręcznie |

## Zasady utrzymania

1. **Liczby mają jedno źródło: `src/config.ts`.** Dokumenty generowane czytają je
   stamtąd, więc nie mogą się rozjechać z grą.
2. Po każdej zmianie reguł: `npm run docs` (a po zmianie terenu także `npm run maps`). Test `tests/docs.test.ts` nie
   przechodzi, dopóki pliki na dysku różnią się od wygenerowanych.
3. Opisy słowne (do czego służy budynek, jak użyć jednostki) są w
   `tools/docs.ts` — poprawia się je tam, nie w plikach `.md`.
4. Zmiana zasad rozgrywki, której nie da się wyrazić liczbą (nowa mechanika,
   nowy budynek, zmiana sterowania), trafia do `blueprint/GAMEPLAY.md` w tym samym
   commicie co kod.
5. Budynek albo jednostka dodane do gry muszą mieć wpis w `tools/docs.ts` —
   inaczej projekt się nie skompiluje (tabele są typowane po rodzajach).
