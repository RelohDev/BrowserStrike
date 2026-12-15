# Browser Strike 0.15.0 · oprawa hal, schody i wydajność

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.14.0](testing-v0.14.md) · [Odbiór 0.13.0](testing-v0.13.md) · [Odbiór 0.12.0](testing-v0.12.md) · [Odbiór 0.11.0](testing-v0.11.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. W obu wydaniach sprawdzono noc na Wysokiej i Ultra, a także dzień na Ultra. Każdy wariant zmierzono raz. Wersja 0.15.0 obejmuje m.in. nową powierzchnię ścian i nawiew. Wersja 0.14.0 miała odrębny test toru i meczu, dlatego do zestawienia scen użyto ostatniego pełnego pomiaru z 0.13.0.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.13.0 Noc · Wysoka 1080p | 60,0 FPS | 53,6 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.13.0 Noc · Ultra 1440p | 37,6 FPS | 26,6 FPS | 34,7 / 35,3 ms | 675 | 102 ms | 24,94 s |
| 0.13.0 Dzień · Ultra 1440p | 36,0 FPS | 24,4 FPS | 34,8 / 35,3 ms | 696 | 117 ms | 26,65 s |
| 0.15.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,4 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.15.0 Noc · Ultra 1440p | 36,9 FPS | 26,6 FPS | 34,8 / 35,2 ms | 695 | 102 ms | 25,74 s |
| 0.15.0 Dzień · Ultra 1440p | 35,7 FPS | 24,2 FPS | 34,9 / 35,3 ms | 712 | 102 ms | 27,39 s |

| Profil 0.15.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Noc · Wysoka 1080p | 5401 | 4,30 ms | 12,99 ms | 250 | 1 387 100 |
| Noc · Ultra 1440p | 3323 | 5,80 ms | 57,47 ms | 351 | 1 886 094 |
| Dzień · Ultra 1440p | 3213 | 5,20 ms | 60,34 ms | 348 | 1 886 094 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Nocny mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 41,8 FPS** i **1% low 24,2 FPS**. Czas klatki p95 wyniósł 34,7 ms, a p99 wyniósł 35,3 ms. Odnotowano 354 spadków poniżej 30 FPS przez łącznie 12,57 s. Najdłuższy spadek trwał 85 ms.
- 90 sekund sterowania po restarcie dało 51,90 s aktywnych rund i 2169 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Najdłuższy odstęp między dwiema klatkami wyniósł 51,8 ms. W poprzednim wydaniu wynosił 99,1 ms. Każda seria obejmuje jeden mecz, więc ta różnica może wynikać z przebiegu gry. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-15.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Próby w 0.15.0

- **111 testów logiki** z 18 symulowanymi meczami. [Schody](../tests/stairs.test.ts) sprawdzono na wszystkich 12 biegach w obu kierunkach, podczas biegu, chodu i kucania. Na środkowym odcinku podejścia w Hali 02 różnica między największą a najmniejszą prędkością poziomą wyniosła około 0,14 m/s przy stałym biegu. Przed zmianą wahania przy wchodzeniu na stopnie dochodziły do 2,34 m/s. Przy zatrzymaniu na 4 s przemieszczenie w poziomie wyniosło poniżej 0,1 mm. Po ponownym skoku postać wróciła na schody.
- [Próbki ruchu](../tests/pose.test.ts) przy 30, 36, 41,6, 60 i 144 Hz sprawdzają interpolację w kontrolowanym ruchu 5 m/s i pomijanie przerw. To wartości syntetyczne. Fizyczny monitor pracował przy 60 Hz. Protokół 10 chroni przed użyciem innej wersji ruchu na kliencie i serwerze.
- **73 kadry** w Chromium na GPU oraz lokalna [galeria](compare.html#hall). Wyłączenie pasków nawiewu w tym samym ujęciu zmieniło 1114 pikseli za dnia i 825 nocą. Test sprawdził również bezruch wirnika i pasków podczas pauzy. [Testy nawiewu](../tests/air.test.ts) obejmują ruch i dźwięk.
- **Tor w Hali 02** w Chromium na Ultra przy 1440 × 900. Po próbie wspinaczki, ślizgu, pauzy i restartu skrypt sterujący klawiaturą i myszą zaliczył osiem punktów i zapisał rekord. Czas wyniósł 12,22 s za dnia i 12,25 s nocą. [Test toru](../tests/course.ts) na końcu wraca do pojedynku.
- **Sieć**. 12 klientów WebSocket, trzy rundy z takim samym wynikiem obu stron, powrót z tokenem, migracja gospodarza i przejęcie bota. Test HTTPS, sesji oraz WSS w izolowanym projekcie Caddy i Node. Pierwsze ustawienie skrzyni w Hali 02 zablokowało trasę w teście pojedynku. Po zwężeniu skrzyni test przeszedł bez zmian scenariusza.
- **Gra w Chromium**. Pojedynek z aktywnym botem, pauza, wspinaczka, ślizg, zmiana trybu, rozgrywka 6 na 6, powiększenie, dwie karty LAN i rozróżnianie pseudonimów. Import przygotowanej mapy GLB i odrzucenie niezgodnej wersji modelu.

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
