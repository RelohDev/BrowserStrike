# Browser Strike 0.19.0 · okna i plakaty

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.18.0](testing-v0.18.md) · [Odbiór 0.17.0](testing-v0.17.md) · [Odbiór 0.16.0](testing-v0.16.md) · [Odbiór 0.15.0](testing-v0.15.md) · [Odbiór 0.14.0](testing-v0.14.md) · [Odbiór 0.13.0](testing-v0.13.md) · [Odbiór 0.12.0](testing-v0.12.md) · [Odbiór 0.11.0](testing-v0.11.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Odbiór lokalnej wersji 0.19.0

- **Gra na tym Macu**. [Menu](screens/home-19.jpg) na [porcie 4783](http://127.0.0.1:4783/) pochodzi z [lokalnej kopii tylko do odczytu](../README.md#lokalna-kopia-przy-małej-ilości-miejsca-w-dockerze). Docker potwierdził stan `healthy` i wersję 0.19.0. W izolowanej sieci Caddy przeszły próby HTTPS, logowania, sesji oraz gry przez WSS. Adres na tym komputerze jest dostępny wyłącznie lokalnie.
- **Kompilacja i 138 testów**. TypeScript, Vite i zestaw z 18 symulowanymi meczami zakończone bez błędów. Próby [arkuszy](../tests/broadside.test.ts) oraz [przewodów](../tests/weather.test.ts) sprawdzają ruch przy różnych FPS, spoczynek, mocowanie, przeszkody oraz pauzę.
- **Rozgrywka w Chromium z GPU**. Bot zdobył punkt i w kolejnej próbie gracz uzyskał punkt. Przeszły wejście na skrzynię i zejście, ślizg i powrót do biegu, pauza, zakupy, nocny mecz 6 na 6, wybór i start po obu stronach ewakuacji, trening i dwa oddzielne połączenia w lobby. Podczas testu dostęp do zewnętrznych usług HTTP był zablokowany. [Kadr z nocnego meczu](screens/play-19.jpg).
- **Sieć i układy**. 12 z 12 klientów WebSocket otrzymało pełny stan. Zgodny wynik pojedynku 3 do 0, powrót po połączeniu, przejęcie bota i zmiana gospodarza. Przeszły walidacja pięciu układów i przykładowego pokoju, [import GLB](../tests/map.ts), pojedynek, lobby 2 na 2 i odrzucenie niewłaściwej wersji modelu. Protokół 13 pozostaje bez zmian.

## Kontrola obrazu

[Porównaj okna i plakaty](compare.html#panes19). Z zestawu 96 ujęć wybrano 22 kadry obejmujące wszystkie pięć map i cztery profile graficzne. Wśród nich było 10 nowych ujęć dziennych i nocnych. W czterech próbach [test okien](../tests/yardMotion.ts) zmienia pojedyncze parametry przy zatrzymanym zegarze. Na dziennym ujęciu Hali 02 zmiana ugięcia przewodów dała 5440 pikseli różnicy przekraczającej 12 jednostek sumarycznej zmiany RGB. Przesunięcie czasu opadu o 0,41 s zmieniło 11 601 pikseli powyżej progu 9 nocą, a w dzień zero. W obu ujęciach dwa jednakowe renderowania nie wykazały różnic. U góry plakaty pozostały nieruchome, w dolnej części odchyliły się o ponad 20 cm w odpowiedzi na ruch obok mocowania.

```sh
BS_VIEWS=yard-sun,night-yard-sun,yard-sky,night-yard-sky,yard-bay,night-yard-bay,yard-west,night-yard-west,yard-paper,night-yard-paper,classic,hall,smoke-low,smoke-medium,smoke-ultra,night-press-sign,mill,night-worker,desk,night-desk,catch,night-catch npm run test:visual
```

## Wydajność

W krótkiej próbie funkcjonalnej 0.19.0 na Apple M1, w Chromium z obszarem strony 1024 × 640, licznik nocnego meczu 6 na 6 pokazał 60 FPS, 1% low 57 FPS, p95 17,5 ms i p99 17,6 ms. Pomiar obejmuje fragment gry, w którym postać była nieruchoma. Nie powtarzano 90-sekundowych prób tej wersji w 1440p ani pełnego pomiaru meczu.

[Raport 0.18.0](testing-v0.18.md) zawiera ostatni pełny test wydajności sprzed zmiany szyb i plakatów. Dla tej wcześniejszej wersji w scenie kontrolnej Wysoka 1080p nocą osiągnęła 60,0 FPS, Ultra 1440p za dnia 34,0 FPS, a nocą 34,7 FPS. W oddzielnym meczu nocnym z 11 botami Ultra osiągnęło 38,8 FPS.

## Jak odtworzyć próby

Do testów programistycznych użyj Node 26, `npm ci`, `npm run build` i jednorazowo `npx playwright install chromium`. Testy lokalnej instancji wykonuj bez równoczesnej sesji graczy. Przed pomiarami pozostaw przeglądarkę na pierwszym planie, wyłącz inne zadania GPU i zanotuj renderer. Polecenia powtarzające testy z portem 4783 zakładają działające [lokalne Compose](../README.md#na-tym-macu-przez-docker-compose).

| Polecenie | Zakres |
| --- | --- |
| `npm run check` i `npm run build` | TypeScript i kompilacja do katalogu `dist` |
| `BS_LAYOUT_TRIALS=1 npm test` | Wszystkie testy logiki i 18 meczów. Bez zmiennej środowiskowej pomijany jest dłuższy test układu. |
| `npm run audit:mission -- 6` | 36 meczów misji z nieruchomym klientem i bez niego. |
| `npm run bake:light` | Przeliczenie danych pięciu scen po zmianach geometrii. Pliki wydania są w repozytorium. |
| `npm run validate` i `npm run test:map` | Siatki poziomów, paczka pokoju, klient GLB i uszkodzona kopia |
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

[Kontroler kapsuły](../src/shared/motion.ts) rozwiązuje kontakt z bryłami poziomu. Postacie nie wypychają się wzajemnie. Trzy strefy trafienia są wspólne dla wszystkich wariantów. [Boty](../src/server/bot.ts) korzystają z Recast w większej hali, Drukarni i na importowanych mapach. Hala 01 zachowuje graf tras. [Babylon.js](../src/client/render.ts) renderuje przez WebGL 2. Kontrolowana grupa LAN jest założeniem projektu. Klient dostaje pozycje graczy, a serwer ma ostatnie słowo w sprawie wyniku. Nie przeprowadzano audytu odporności na zmodyfikowanych klientów publicznych.

## Testy niewykonane

- Dwa fizyczne komputery, 12 fizycznych klientów, firmowy LAN, rzeczywiste opóźnienia oraz ustawienia zapór, DNS i zaufania do certyfikatu. Nie wykonano migracji na osobny serwer Ubuntu.
- Weryfikacja minimum 30 FPS na słabszym komputerze biurowym oraz pół godziny rzeczywistej rozgrywki w przeglądarce na takim sprzęcie. Brak pomiaru na monitorze powyżej 60 Hz. Nie odłączano fizycznego łącza internetowego.
- Chrome i Edge w oknie, prawdziwa blokada kursora i klawiatury, pełny ekran, powrót z innej aplikacji i test słuchawkowy. W Chromium bez okna blokada kursora była niedostępna i testy korzystały z obsługi zastępczej.
- Ocena komfortu, satysfakcji z gry i równowagi stron przez ludzi. [Scenariusz odbioru](playtest.md) zawiera kartę zgłoszeń.
- Rzeczywisty oczyszczony skan 3D i jego zgodność z fizycznym wnętrzem. Zweryfikowany proces przyjmuje przygotowany model GLB i oddzielny opis kolizji. Rekonstrukcję zdjęć lub chmury punktów wykonuje autor mapy przed importem.
