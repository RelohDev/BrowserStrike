# Browser Strike 0.20.0 · Terminal Północny

**15 grudnia 2026 r.** · [Mapa i nawigacja](layout.md) · [Testy 0.19.0](testing-v0.19.md) · [Instalacja](../INSTALL.md)

## Co sprawdziliśmy

Kompilacja produkcyjna i sprawdzenie typów zakończyły się powodzeniem. Wszystkie 144 testy logiki przeszły z włączonymi dłuższymi symulacjami.

- **Skala**. Obrys 312 × 255 m daje 79 560 m². Obrys Drukarni 78 × 68 m daje 5 304 m². Stosunek 15 do 1 dotyczy rzutu poziomego bez doliczania pięter i odejmowania przeszkód.
- **Ruch**. Wszystkie 16 drabin pozwala wejść i zejść. Test przechodzi ruch krok po kroku, sprawdza wolne miejsce dla kapsuły, zmianę kierunku, odskok i zgodność po odtworzeniu pakietu. Schody sprawdzono w biegu, chodzie i kucaniu w obu kierunkach. Na Terminalu jest 480 stopni.
- **Szkło**. Trafienie usuwa konkretną szybę z geometrii widocznej w grze i z kolizji. W oddzielnym meczu pozostaje nienaruszona. W nowej rundzie wraca. Ten sam panel zniknął u wszystkich 24 klientów testowych i wrócił po rozgrzewce. Stare mapy zachowują poprzednie zachowanie szkła.
- **Sieć**. W izolowanym pokoju 24 klientów WebSocket zajęło wszystkie miejsca, otrzymało potwierdzenie wejść i pełny stan. Serwer odrzucił 25. klienta i pozwolił odzyskać rezerwację po rozłączeniu. Osobno przeszły próby 12 klientów, trzech rund pojedynku, lobby, migracji gospodarza i przejęcia bota.
- **Instalacja lokalna**. Uruchomiono wersję 0.20.0 przez [lokalną kopię z bibliotekami obrazu](../README.md#lokalna-kopia-przy-małej-ilości-miejsca-w-dockerze). Osobna próba przez Caddy objęła HTTPS, logowanie i sesję WSS. Sprawdzono też odczyt przykładowej mapy GLB.

## Czas dojścia

[Próba ruchu](../tests/levels.test.ts) prowadzi kapsułę z każdego startu do środka każdego celu po trasie wyznaczonej przez Recast. Pomiar w sekundach, przy nienaruszonych szybach, bez walki i czasu przygotowań.

| Drużyna | Cel A, od najkrótszego do najdłuższego czasu | Cel B |
| --- | ---: | ---: |
| T | 21,02–35,40 | 21,02–35,20 |
| CT | 21,02–35,38 | 21,00–35,28 |

Ukończono 48 z 48 dojść oraz 40 z 40 losowych tras na poziomie placu. Trasy z obu stron mają podobną długość. Ocena balansu wymaga meczów z ludźmi.

W czterech dodatkowych symulacjach pierwszej rundy z samymi botami i ziarnem 42 pierwsza postać docierała na odległość 5 m od strefy po 20,1–21,9 s. Obie rundy Punktów A/B zakończyły się aktywacją celu. Obie rundy Ewakuacji zakończyły się eliminacją. To pojedyncze obserwacje dla obu wielkości drużyn.

## Próby w przeglądarce

[Wybór mapy](screens/terminal-menu-20.jpg) · [Lobby](screens/terminal-lobby-20.jpg) · [Widok z wieży](screens/terminal-port-20.jpg) · [Strona startowa drużyny](screens/terminal-game-20.jpg) · [Tabela wyników](screens/terminal-table-20.jpg)

W Chromium sprawdzono dzień i noc oraz liczbę widocznych szyb przed rozbiciem, po usunięciu jednego panelu i po przywróceniu wszystkich 32. Osobno sprawdzono prawdziwe sterowanie z klawiatury, w tym wejście na piętro i zejście tą samą drabiną.

W grze solo przetestowano Ewakuację nocą w składach 6 na 6 oraz Punkty A/B za dnia w składach 12 na 12. W drugim meczu po zejściu z drabiny gracz rozbił szybę, przeszedł przez otwór i doszedł do następnej drabiny. Test sprawdził też czytelność podpisów członków drużyny w grupie. W dotychczasowych mapach ponownie sprawdzono pojedynek, wspinanie, ślizg, zakupy, obie strony Ewakuacji oraz połączenie dwóch profili Chromium.

## Wydajność

W około 40-sekundowej próbie 12 na 12 z 23 botami na Apple M1, w Chromium z akceleracją Metal, przy obszarze strony 1366 × 768 i profilu Ultra licznik pokazał średnio **60 FPS**, 1% low **41 FPS**, p95 **18,3 ms** i p99 **18,6 ms**. Odnotowano jeden spadek z czasem klatki około 49 ms. Po przejściu przez szybę gracz przez 30 s obserwował plac z jednego miejsca. To wynik z początku rundy na jednym urządzeniu. Płynność na innych stanowiskach i podczas pełnego meczu wymaga osobnego pomiaru.

## Jak odtworzyć próby

Do testów programistycznych użyj Node 26, `npm ci`, `npm run build` i jednorazowo `npx playwright install chromium`. Testy lokalnej instancji wykonuj bez równoczesnej sesji graczy. Przed pomiarami pozostaw przeglądarkę na pierwszym planie, wyłącz inne zadania GPU i zanotuj renderer. Polecenia powtarzające testy z portem 4783 zakładają działające [lokalne Compose](../README.md#na-jednym-komputerze-przez-docker-compose).

| Polecenie | Zakres |
| --- | --- |
| `npm run check` i `npm run build` | TypeScript i kompilacja do katalogu `dist` |
| `BS_LAYOUT_TRIALS=1 npm test` | Wszystkie testy logiki i 18 meczów. Bez zmiennej środowiskowej pomijany jest dłuższy test układu. |
| `npm run audit:mission -- 6` | 36 meczów misji z nieruchomym klientem i bez niego. |
| `npm run bake:light` | Przeliczenie danych pięciu scen po zmianach geometrii. Pliki wydania są w repozytorium. |
| `npm run validate` i `npm run test:map` | Siatki poziomów, paczka pokoju, klient GLB i uszkodzona kopia |
| `npm run test:terminal` | 24 połączenia, rozbicie szyby, lobby, oba tryby, wejście po drabinie i przejście przez otwór w Chromium. Wariant `BS_EXTENDED=1 npm run test:terminal` wydłuża pomiar o około 30 sekund. |
| `npm run test:net`, `npm run test:duel`, `npm run test:lobby` | Lokalne serwery tymczasowe, 12 gniazd, trzy rundy i przejęcie miejsca |
| `npm run test:pair` | Dwa profile Chromium i trzy rundy na syntetycznej mapie na osobnym porcie |
| `npm run test:handoff` | Zatrzymanie, przywołanie, przekazanie opieki, a następnie ewakuacja pracownika w osobnym pokoju 2 na 2 w Chromium |
| `npm run test:course` i `ARENA_NIGHT=1 npm run test:course` | Próby toru za dnia i nocą na osobnym porcie w Chromium z GPU |
| `npm run test:visual` | Powtarzalne kadry i asercje widoczności na tymczasowym serwerze |
| `npm run test:e2e -- --gpu` | Trening, wspinanie, sklep, luneta oraz LAN w Chromium na porcie 4783 |
| `ARENA_URL=http://127.0.0.1:4783 npm run test:office` | Interfejs drużynowy i pomiar rzeczywistej rozgrywki z botami. Bez zmiennej używa nowego, tymczasowego serwera. |
| `npm run test:measure` | Kompilacja, mecz 6 na 6 i trzy próby graficzne uruchamiane po kolei na osobnych serwerach. Katalog `test-results/measures` zawiera datowane wyniki i obrazy. |
| `npm run test:graphics -- --gpu` | Domyślnie 720p. Dla Wysokiej poprzedź polecenie `ARENA_QUALITY=2`, dla Ultra `ARENA_QUALITY=3`. |
| `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:graphics -- --gpu` i `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` | Próby nocne w scenie kontrolnej i meczu na Ultra. |
| `npm run bench -- 1800` i `npm run test:soak -- 12` | Symulacja 3 × 30 min i osobno próba 12 minut czasu rzeczywistego |
| `docker compose --env-file .env.example config --quiet` | Weryfikacja składni i podstawień przykładowej konfiguracji LAN |
| `BS_USE_SNAPSHOT=1 npm run test:lan` | Test z lokalną kopią przygotowaną poleceniem `npm run local:snapshot`. Wymaga dostępnego lokalnie obrazu Caddy. |
| `npm run test:lan` | Po zbudowaniu lokalnego obrazu gry, z dostępnym obrazem `caddy:2-alpine`. Tworzy i usuwa wyłącznie swój jednorazowy projekt. |
| `npm run format` i `npm run credits` | Formatowanie źródeł i odtworzenie spisu licencji |

Skrypty zapisują lokalne pomiary i zrzuty do katalogu `test-results`. Podczas inicjalizacji Rapier 0.19.3 zgłasza ostrzeżenie o przestarzałych parametrach ładowania WASM. Testy ruchu, start klienta i serwera przeszły. Ścieżka programowa SwiftShader nadaje się do sprawdzania funkcji, pomiary GPU w tym raporcie pochodzą z Metal.

## Architektura i ograniczenia

[Serwer](../src/server/index.ts) przyjmuje wejścia. [Symulacja](../src/server/match.ts) co 1/60 s rozstrzyga ruch, trafienia, zakupy i cele. Stan wysyła co drugi krok. [Worker](../src/client/net.worker.ts) koduje wejścia, ponownie przelicza niepotwierdzone kroki lokalnego ruchu i interpoluje innych graczy z opóźnieniem około trzech kroków. Serwer odtwarza pozycje maksymalnie sześć kroków wstecz. Kliknięcie może wywołać lokalną animację i efekt dźwiękowy. Znacznik trafienia oraz zmiana zdrowia wymagają decyzji serwera.

[Kontroler kapsuły](../src/shared/motion.ts) rozwiązuje kontakt z bryłami poziomu. Postacie nie wypychają się wzajemnie. Trzy strefy trafienia są wspólne dla wszystkich wariantów. [Boty](../src/server/bot.ts) korzystają z Recast w większej hali, Drukarni, na Terminalu i na importowanych mapach. Hala 01 zachowuje graf tras. [Babylon.js](../src/client/render.ts) renderuje przez WebGL 2. Kontrolowana grupa LAN jest założeniem projektu. Klient dostaje pozycje graczy, a serwer ma ostatnie słowo w sprawie wyniku. Nie przeprowadzano audytu odporności na zmodyfikowanych klientów publicznych.

## Testy niewykonane

- Dwa fizyczne komputery, 24 fizycznych klientów, firmowy LAN, rzeczywiste opóźnienia oraz ustawienia zapór, DNS i zaufania do certyfikatu. Nie wykonano migracji na osobny serwer Ubuntu.
- Weryfikacja minimum 30 FPS na słabszym komputerze biurowym oraz pół godziny rzeczywistej rozgrywki w przeglądarce na takim sprzęcie. Brak pomiaru na monitorze powyżej 60 Hz. Nie odłączano fizycznego łącza internetowego.
- Chrome i Edge w oknie, prawdziwa blokada kursora i klawiatury, pełny ekran, powrót z innej aplikacji i test słuchawkowy. W Chromium bez okna blokada kursora była niedostępna i testy korzystały z obsługi zastępczej.
- Ocena komfortu, satysfakcji z gry i równowagi stron przez ludzi. [Scenariusz odbioru](playtest.md) zawiera kartę zgłoszeń.
- Rzeczywisty oczyszczony skan 3D i jego zgodność z fizycznym wnętrzem. Zweryfikowany proces przyjmuje przygotowany model GLB i oddzielny opis kolizji. Rekonstrukcję zdjęć lub chmury punktów wykonuje autor mapy przed importem.
