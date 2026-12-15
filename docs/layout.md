# Mapy i próby botów

W 0.15 skrócono prasę przy dolnym wejściu do biura w Drukarni Średniej. Z boku schodów pozostaje 1,5 m. W Hali 02 zwężono jedną skrzynię do 3,2 m i dopasowano ją do ściany biegu schodów. Przeliczono światło dzienne i nocne dla obu map. [Próby schodów](../tests/stairs.test.ts) kontrolują wszystkie 12 podejść, w tym zatrzymanie i skok z połowy wysokości.

| Mapa              | Obrys w metrach | Układ gry                                                                    |
| ----------------- | --------------- | ---------------------------------------------------------------------------- |
| Hala 01           | 18 × 28         | Sala referencyjna do prób zatrzymania, celności i schodów.                   |
| Hala 02           | 24 × 36         | Pojedynek z bocznym podestem i dwoma wejściami.                              |
| Drukarnia Mała    | 32 × 40         | Stara maszynownia, przesunięte linie maszyn, jeden cel A i boczny podest.    |
| Drukarnia Średnia | 60 × 50         | Dwie hale, dwa cele, trzy przejścia i krótsze dojścia dla sześciu osób.      |
| Drukarnia         | 78 × 68         | Hala offsetowa 44 × 68 m i sąsiednia ekspedycja 28 × 48 m dla dwunastu osób. |
| Terminal Północny | 312 × 255       | 6 na 6 i 12 na 12, wiadukt, dwie antresole i cztery wieże obserwacyjne. |

## Terminal Północny

Na [placu](../public/terminal.jpg) można dotrzeć do obu stref na poziomie gruntu albo po wiadukcie długości 168 m. Strefa A leży 73 m na zachód od środka, B tyle samo na wschód. W Ewakuacji osoby do przeprowadzenia czekają w strefach pod wiaduktem, a wyjście znajduje się przy starcie CT. Odległość od środkowego startu do celu w linii prostej wynosi około 124 m.

Na każdą antresolę i wieżę wchodzi się po schodach lub drabinie. Boty i eskorta korzystają ze schodów. Siatka nawigacji uwzględnia przejścia przy całych szybach. Boty widzą otwory po rozbiciu, ale planując dłuższą drogę, mogą wciąż wybrać obejście. Serwer utrzymuje osobny stan szyb i kolizji dla każdego pokoju. Wspólna siatka nie wymaga ponownego generowania podczas meczu.

## Drukarnia

A leży w hali offsetowej, B w ekspedycji. Na pełnej mapie budynki łączą wąskie przejście przy składzie papieru na północy, szersze przejście wysyłki na południu i przeszklony most między biurem mistrza a galerią. Most znajduje się 3,06 m nad parterem. Każda strona mostu ma wejście schodami od północy i od południa. Poza obrysem budynków i łączników nie ma podłogi. Na parterze pod antresolą można przejść na drugą stronę hali.

Szyby zatrzymują postać i pociski. Bot widzi przez szybę przy odpowiedniej widoczności i próbuje dojść do ostatniej obserwowanej pozycji. Dym zasłania widok. Ściany ograniczają zasięg słuchu, a bot zapamiętuje przybliżony punkt dźwięku. Osoba eskortująca wybiera przejście do wyjścia, omijając odległe starcia. Po odprowadzeniu jednego zakładnika bot może wrócić po kolejnego. Boty osłaniają różne stanowiska w obrębie celów.

## Czas dojścia

Próba zaczyna się na środkowym stanowisku danej strony. Postać biegnie trasą Recast, a Rapier rozstrzyga kolizje w krokach po 1/60 s. Pomiar kończy się w promieniu 0,32 m od znacznika. Podczas tej próby pole jest puste.

| Mapa    |  T → A | CT → A |   T → B |  CT → B |
| ------- | -----: | -----: | ------: | ------: |
| Mała    | 4,45 s | 3,52 s |       — |       — |
| Średnia | 5,48 s | 4,23 s |  8,83 s |  8,72 s |
| Pełna   | 9,18 s | 8,10 s | 11,10 s | 10,97 s |

Na pięciu mapach symulator sprawdził po 40 losowych tras między punktami parteru. Postać dotarła do celu w 200 z 200 prób. Osobny test kierował postać z każdego z czterech podejść po schodach do środka mostu i z powrotem. Na obu mapach z mostem przeszła wszystkie 16 tras oraz oba łączniki parteru. Dodatkowe przypadki obejmują hamowanie pod ścianą, ślizg, skok, materiały podłoża, słuch i widoczność przez szybę. Aktywny przeciwnik pokonał bezczynnego klienta w 100/100 prób w Hali 01 i 20/20 w Hali 02.

## Pełne mecze

Symulator rozegrał 18 meczów, po trzy dla każdej kombinacji rozmiaru i trybu. Jedno miejsce zajmował bezczynny gracz, pozostałe obsadzały boty na normalnym poziomie. Symulacja obejmowała zakupy, przerwy, zmianę stron po trzech rundach i koniec meczu. Użyte ziarna losowe to 42, 7961 i 15880. W zależności od ziarna gracz zaczynał po stronie T lub CT. Wyniki dotyczą symulacji na serwerze bez renderowania.

| Tryb      | Skład | Rundy | Wygrane T / CT | Wygrane T / CT po zmianie stron | Wzrokowy kontakt, mediana | Pierwszy strzał, mediana [min–max] |
| --------- | ----- | ----: | -------------: | ------------------------------: | ------------------------: | ---------------------------------: |
| Moduł | 2 × 2 | 13 | 5 / 8 | 2 / 2 | 2,73 s | 3,37 s [3,02–4,08] |
| Moduł | 3 × 3 | 13 | 6 / 7 | 3 / 1 | 3,45 s | 4,33 s [3,83–12,17] |
| Moduł | 6 × 6 | 16 | 5 / 11 | 2 / 5 | 4,37 s | 5,58 s [4,95–6,10] |
| Ewakuacja | 2 × 2 | 14 | 7 / 7 | 4 / 1 | 2,82 s | 3,30 s [3,18–3,55] |
| Ewakuacja | 3 × 3 | 16 | 5 / 11 | 3 / 4 | 4,08 s | 5,05 s [4,13–7,20] |
| Ewakuacja | 6 × 6 | 16 | 5 / 11 | 2 / 5 | 4,47 s | 5,42 s [4,88–5,93] |

W 18 symulowanych meczach wersji 0.7.0 rozegrano 88 rund. Obie osoby udało się ewakuować w 29 z 46 rund. W 42 rundach drugiego trybu boty aktywowały moduł 21 razy. W dwunastu przypadkach odliczanie dobiegło końca, w pięciu obrońcy rozbroili moduł, a pozostałe cztery rundy po aktywacji zakończyła eliminacja. Czasy w tabeli liczą się od rozpoczęcia gry po fazie zakupów.

## Co zmienia nieruchomy gracz

Dodatkowe 36 meczów z modułem w 0.7.0. Dla każdej liczebności porównano sześć identycznych ziaren z nieruchomym klientem i sześć z samymi botami. Liczba rund zależy od wyników wcześniejszych rund. W pierwszej grupie człowiek zachowuje kontrolę nad miejscem nawet wtedy, gdy nie wciska klawiszy.

| Skład | Rundy z bezczynnym graczem | Koniec czasu | Z tego moduł trzymał gracz | Rundy samych botów | Koniec czasu | Wygrane T / CT samych botów |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 × 2 | 26 | 11 | 8 | 34 | 0 | 28 / 6 |
| 3 × 3 | 27 | 8 | 6 | 32 | 0 | 22 / 10 |
| 6 × 6 | 29 | 6 | 2 | 32 | 0 | 9 / 23 |

W 22 z 25 rund zakończonych upływem czasu po stronie atakującej nie było już aktywnego bota. W pozostałych trzech trzeba rozróżnić powrót po upuszczony moduł i oczekiwanie na ruch gracza. Próba sygnalizuje też możliwą przewagę innej strony przy różnej liczbie graczy. Sześć meczów na wariant to za mało, by na tej podstawie zmieniać mapę lub reguły dla ludzi.

## Powtórzenie pomiarów

```sh
npm run validate
npm run audit:mission -- 6
node --test tests/simulation.test.ts tests/rounds.test.ts
BS_LAYOUT_TRIALS=1 node --test tests/levels.test.ts
```
