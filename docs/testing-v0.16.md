# Browser Strike 0.16.0 · materiały i ruch na pochyłości

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.15.0](testing-v0.15.md) · [Odbiór 0.14.0](testing-v0.14.md) · [Odbiór 0.13.0](testing-v0.13.md) · [Odbiór 0.12.0](testing-v0.12.md) · [Odbiór 0.11.0](testing-v0.11.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. W obu wydaniach sprawdzono noc na Wysokiej i Ultra, a także dzień na Ultra. Każdy wariant zmierzono raz. W 0.16.0 zmieniło się odwzorowanie szczegółów betonu, zasięg jasnych partii, oświetlenie schodów oraz cienie pod drobnymi obiektami.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.15.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,4 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.15.0 Noc · Ultra 1440p | 36,9 FPS | 26,6 FPS | 34,8 / 35,2 ms | 695 | 102 ms | 25,74 s |
| 0.15.0 Dzień · Ultra 1440p | 35,7 FPS | 24,2 FPS | 34,9 / 35,3 ms | 712 | 102 ms | 27,39 s |
| 0.16.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.16.0 Noc · Ultra 1440p | 32,4 FPS | 19,3 FPS | 35,1 / 49,1 ms | 787 | 118 ms | 32,94 s |
| 0.16.0 Dzień · Ultra 1440p | 34,3 FPS | 21,2 FPS | 35,1 / 35,4 ms | 756 | 152 ms | 30,83 s |

| Profil 0.16.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Noc · Wysoka 1080p | 5401 | 4,40 ms | 13,31 ms | 255 | 1 385 660 |
| Noc · Ultra 1440p | 2914 | 5,80 ms | 64,88 ms | 358 | 1 883 934 |
| Dzień · Ultra 1440p | 3084 | 5,20 ms | 62,57 ms | 354 | 1 883 934 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Nocny mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 37,0 FPS** i **1% low 24,0 FPS**. Czas klatki p95 wyniósł 34,8 ms, a p99 wyniósł 35,3 ms. Odnotowano 485 spadków poniżej 30 FPS przez łącznie 18,30 s. Najdłuższy spadek trwał 84 ms.
- 90 sekund sterowania po restarcie dało 60,62 s aktywnych rund i 2241 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Najdłuższy odstęp między dwiema klatkami wyniósł 65 ms. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-16.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Próby w 0.16.0

- **117 testów logiki** z 18 symulowanymi meczami. Na dwunastu [biegach schodów](../tests/stairs.test.ts) wykonano ślizg z takim samym rozbiegiem w obie strony. W dół postać pokonywała w poziomie około 3,32 m w 34 krokach symulacji i osiągała 6,05 m/s. Pod górę zatrzymywała się po około 0,78 m w 18 krokach. Sprawdzono skręt, anulowanie i powtórzenie ruchu z zapisanego stanu. Klient i serwer wymagają protokołu 11.
- **76 kadrów GPU** i [galeria](compare.html#detail16). Na fragmencie posadzki o wymiarach 107 × 92 w ujęciu `factory` na Wysokiej p95 różnicy bezwzględnej między zielonym kanałem piksela a średnią z czterech sąsiadów zmalał z 15,25 do 7,25 w skali 0–255. Na fragmencie nasłonecznionego muru 149 × 67 w ujęciu `masonry` na Ultra odsetek zielonych próbek o maksymalnej wartości zmalał z 68% do 0%. Średnia spadła z 248,1 do 232,25. Oba pomiary dotyczą tylko wybranych obszarów bufora przed kompresją obrazu.
- **Tor w Hali 02** w Chromium na Ultra przy 1440 × 900. W pierwszej serii z równoległym obciążeniem jeden bieg nocny utknął przy drugiej wspinaczce, mimo wskazówki „Teraz!”. Powtórzenie bez zmian zakończyło się po 12,27 s. Nie udało się potwierdzić przyczyny. Do wyświetlania podpowiedzi przy podbieganiu dodano margines dwóch kroków symulacji. Zasięg wspinaczki pozostał taki sam. Następnie [test klawiaturą i myszą](../tests/course.ts) pokonał osiem punktów, zapisał rekord i wrócił do pojedynku w trzech próbach. Czas na torze wyniósł 12,37 s za dnia oraz 12,37 s i 12,32 s nocą.
- **Sieć i przeglądarka**. Sprawdzono 12 klientów WebSocket, trzy rundy pojedynku, lobby i powrót z tokenem. Chromium przetestował import GLB i odrzucenie pliku z błędną sumą, pojedynek z aktywnym botem, pauzę, sterowanie, grę 6 na 6 oraz dwie karty z różnymi nazwami graczy. Próby obrazu, WebSocket i gry w przeglądarce odbyły się przed ostatnią zmianą podpowiedzi na torze. Po niej powtórzono testy logiki i toru, sprawdzono HTTPS, sesję i WSS z Caddy oraz wykonano powyższe pomiary. Kontener korzystał z [lokalnej kopii tylko do odczytu](../README.md) z powodu pełnego dysku maszyny wirtualnej Dockera. Nie sprawdzono fizycznej sieci z kilkoma komputerami ani telewizora.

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
