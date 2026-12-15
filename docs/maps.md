# Mapa własna i pokój próbny

Dane poziomu są oddzielone od renderowania, reguł i sterowania postacią. [Definicje poziomów](../src/shared/level.ts) określają podstawowe bloki, starty i znaczniki. Hala 01 ma wymiary 18 × 28, Hala 02 24 × 36, a pełna Drukarnia 78 × 68 jednostek. Jedna jednostka odpowiada założeniu 1 m. Osią pionową jest Y. Współrzędne bloków w JSON opisują ich środki i pełne rozmiary.

## Pierwsza próba

```sh
npm run validate -- sample
npm run validate -- check test-results/room.bsmap
ARENA_MAP=test-results/room.bsmap npm start
```

Na działającym komputerze można zostawić pierwszy serwer włączony i dodać `PORT=4784` przed `ARENA_MAP`. Wtedy otwórz [drugi serwer](http://127.0.0.1:4784/). W menu głównym kliknij kafelek mapy i wybierz **Pojedynek → Mapa → Pokój testowy**. Przykład zawiera także po dwa starty każdej strony, strefę A, dwie osoby do ewakuacji i wyjście. Wybierz 2 na 2 w jednym z trybów drużynowych i tę samą mapę. W prywatnym LAN kliknij wcześniej **Zaloguj się do map serwera** w oknie zmiany trybu. Automatyczny wariant `npm run test:map` startuje na osobnym porcie, sprawdza pobranie GLB, pojawienie się celownika, utworzenie lobby 2 na 2 i odrzucenie zmienionych danych modelu i zapisuje zrzut do `test-results/import.jpg`.

Pokój jest syntetycznym modelem 10 × 14 z przejściem o szerokości 1,6 i progiem wysokości 0,16. [Generator](../tools/room.ts) tworzy GLB z tej samej definicji, co kolizje. Test `node --test tests/import.test.ts` prowadzi kapsułę po siatce z paczki, mierzy osiągniętą wysokość, weryfikuje blokadę ruchu i widoczność po obu stronach ściany. Osobno sprawdź przejście na wprost i pod kątem, skok, kucanie, brak zahaczania, zgodność widocznej krawędzi z trafieniem oraz przejście aktywnego bota. Porównaj czasy klatek przed zmianą i po niej. Próba nie sprawdza jakości rzeczywistej rekonstrukcji ani niedokładności skanera.

## Własny skan

1. Trzymaj zdjęcia, surową chmurę punktów i rekonstrukcję poza katalogiem gry, w prywatnym katalogu autora. Przed skanem usuń widoczne dokumenty, tablice, twarze, rodzinne fotografie, ekrany i identyfikatory. Przerób prywatne pomieszczenia i charakterystyczne szczegóły tak, aby można było udostępnić wynik graczom.
2. W Blenderze lub innym lokalnym edytorze sprawdź znany wymiar. Popraw pion, skalę i otwory, wytnij nadmiarową geometrię, uprość siatkę. Przygotuj UV i własne osadzone tekstury PNG lub JPEG. Zastosuj transformacje i sprawdź orientację wyeksportowanych osi względem próbnego pokoju. Usuń metadane, ukryte obiekty, kamery i animacje.
3. Eksportuj statyczny `scene.glb` w glTF 2.0. Obecny limit to 32 MiB i 260 tys. raportowanych trójkątów. Wersja początkowa dopuszcza `KHR_materials_unlit` i `KHR_texture_transform`. Zrezygnowano z modeli potrzebujących pobierania dekoderów. Zachowaj margines dla pamięci rozpakowanych tekstur.
4. Przygotuj osobny `level.json`, wzorując się na `test-results/room.json`. Dodaj podłogę, zamknięte granice, uproszczone kolizje ścian i schodów. Współrzędne punktów dotyczą stóp, a brył ich środków. Generator próbnego GLB stosuje `[-x, y, z]` dla przejścia z układu gry do prawoskrętnego glTF. Porównaj stronę asymetrycznego detalu po imporcie.

| Dane | Wpływ na tryby |
| --- | --- |
| `starts` | Dwie tablice tej samej długości po 1–6 stabilnych punktów, minimum 0,65 m odstępu. Gra oferuje rozmiary do liczby stanowisk. Zakupy obowiązują w promieniu 5 m od startów danej strony na tym samym poziomie. |
| `sites` | Jeden cel A albo dwa A i B, minimum 5,6 m między środkami. Pusta lista wyłącza tryb modułu. |
| `captives` i `rescue` | Dwie pozycje i wyjście oddalone o ponad 4 m od obu. Pusta lista osób wyłącza ewakuację. |
| `rooms` | Opcjonalne prostokąty do obliczeń akustyki i rozmieszczenia sufitów w wariancie bez modelu. Rzeczywiste kolizje zapewniają `blocks`. |
| `surface` | Opcjonalne `metal`, `beton`, `drewno`, `biuro` albo `szklo`. Kolizja `glass` przepuszcza wzrok, zachowuje fizyczną barierę. |

Pojedynek korzysta z pierwszego stanowiska każdej strony. Przy modelu GLB przygotuj oświetlenie pośrednie w teksturach i zachowaj czytelność obiektów w świetle kierunkowym gry. Nie dołączaj skryptów, kamer ani animacji. Unikaj dużych niewidocznych fragmentów modelu i sprawdź liczbę wywołań rysowania w widoku P.

```sh
npm run validate -- pack level.json maps/local.bsmap scene.glb
npm run validate -- check maps/local.bsmap
```

Opcjonalne pominięcie GLB w poleceniu `pack` włącza wizualizację proceduralną. Eksporter odmawia nadpisania istniejącego pliku. Po zapisaniu `maps/local.bsmap` wykonaj `docker compose -f compose.local.yaml restart game` na tym komputerze albo `docker compose restart game` w LAN. Odśwież menu. Compose montuje katalog `maps` tylko do odczytu. Nie wkładaj tam materiałów źródłowych.

## Co sprawdza walidator

Archiwum ZIP `.bsmap` zawiera `manifest.json` ze schematem 1 i sumami SHA-256, `level.json`, `navmesh.bin` wygenerowane przez Recast i opcjonalny `scene.glb`. Przy imporcie serwer ponownie tworzy siatkę i porównuje wynik. Identyfikator poziomu zawiera skróconą sumę archiwum. Podczas tworzenia rozgrywki klient przekazuje wybraną wersję, a po pobraniu GLB weryfikuje pełną sumę SHA-256 przed wczytaniem modelu. Walidator bada zakres wymiarów i pozycji, podłoże i miejsce na postać, nakładające się starty, ścieżki do znaczników, zgodność nawigacji, błędy GLB i zewnętrzne odwołania. Dostarczaj wyłącznie paczki z zaufanego źródła. Sumy w manifeście służą wykrywaniu zmian.

**Ograniczenie** — zgodność niezależnego skanu z bryłami kolizji trzeba potwierdzić ręcznie. Sprawdź obie strony każdego przejścia, narożniki, schody, otwory i zasłony. Geometria dekoracyjna i zaokrąglone obiekty mają uproszczone obrysy. Brak automatycznej analizy wszystkich niewidzialnych przeszkód.

Klient dostaje gotowy model i dane poziomu, które uczestnik może zapisać. Zalogowanie do gry ogranicza dostęp do prywatnej mapy w LAN. Po pobraniu nie ma technicznej gwarancji usunięcia kopii. Udostępniaj tylko końcową, oczyszczoną wersję.
