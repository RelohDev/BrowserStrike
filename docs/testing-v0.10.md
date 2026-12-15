# Browser Strike 0.10.0 · grafika, fizyka i wydajność

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. W 0.10.0 sprawdzono noc na Wysokiej i Ultra, a także dzień na Ultra. Każdy wariant zmierzono raz. Ostatni pomiar Wysokiej za dnia dotyczy 0.9.0. Sieć, dźwięk, interfejs i logika meczu są w tej próbie wyłączone.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.9.0 Dzień · Wysoka 1080p | 60,0 FPS | 53,4 FPS | 18,4 / 18,7 ms | 0 | 0 ms | 0,00 s |
| 0.9.0 Dzień · Ultra 1440p | 36,1 FPS | 25,4 FPS | 34,9 / 35,3 ms | 722 | 102 ms | 27,28 s |
| 0.10.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.10.0 Noc · Ultra 1440p | 39,5 FPS | 26,1 FPS | 34,6 / 35,2 ms | 620 | 84 ms | 22,03 s |
| 0.10.0 Dzień · Ultra 1440p | 38,7 FPS | 26,6 FPS | 34,8 / 35,3 ms | 671 | 85 ms | 24,36 s |

| Profil 0.10.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Noc · Wysoka 1080p | 5402 | 4,00 ms | 11,83 ms | 240 | 1 057 876 |
| Noc · Ultra 1440p | 3561 | 4,60 ms | 54,27 ms | 314 | 1 203 116 |
| Dzień · Ultra 1440p | 3488 | 4,00 ms | 55,50 ms | 311 | 1 203 116 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Nocny mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 43,7 FPS** i **1% low 19,9 FPS**. Czas klatki p95 wyniósł 34,4 ms, a p99 wyniósł 35,2 ms. Odnotowano 303 spadków poniżej 30 FPS przez łącznie 10,80 s. Najdłuższy spadek trwał 334 ms.
- 90 sekund sterowania po restarcie dało 52,38 s aktywnych rund i 2291 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- W jednym odstępie po 1272. kroku wystąpił przestój 334,1 ms. Był to jedyny odstęp powyżej 67 ms. Rejestr wskazuje 3,8 ms pracy procesora przy rysowaniu i zero nowych shaderów. Przyczyna pozostaje do sprawdzenia. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-10.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Co sprawdzono w 0.10.0

- **79 testów** w tym 18 symulowanych meczów oraz sprawdzenie danych oświetlenia na wszystkich pięciu mapach. Porównano rozkład składowych czerwonej i niebieskiej pod oprawami, osłabienie oświetlenia pod podestem i powtarzalność obliczeń offline. Rapier wypisuje ostrzeżenie o sposobie inicjalizacji.
- **50 kadrów** w Chromium na M1, w tym 11 nocnych. Sprawdzono cztery profile, widoczność w dymie, ujęcia mostu i ekspedycji, porównanie obrazów przed i po narysowaniu wody oraz galerię w trzech trybach.
- W czterech wybranych kadrach nocnych porównano pary obrazów z postacią i po jej ukryciu. W centralnym wycinku 74 × 158 pikseli liczba próbek, dla których suma bezwzględnych różnic w kanałach RGB przekroczyła 65, wyniosła od 1983 do 2118. To kontrola obrazu, a rozpoznawalność dwóch drużyn w ruchu wymaga jeszcze osobnej oceny graczy.
- Próba stereo i poziomu sygnału deszczu obejmuje generowanie próbek i parametry filtra. Odsłuch i równowaga z odgłosami meczu wymagają oceny na docelowych słuchawkach.
- Przez WebSocket połączyło się 12 klientów. W lobby nocny wariant wybrał założyciel. Potwierdzono go u dołączającego gracza z innym ustawieniem i po ponownym połączeniu. Sprawdzono rezerwację miejsca, zastąpienie bota i zmianę gospodarza. Test paczki GLB objął pojedynek, lobby 2 na 2 i odrzucenie modelu o niezgodnej sumie.
- Sprawdzono kompilację i lokalny kontener 0.10.0 na porcie 4783. Próba w Chromium objęła grę z botem, wspinanie, ślizg, zmianę dnia na noc, zakupy, mecz drużynowy, powrót do dnia, trening i dwóch klientów. HTTPS z logowaniem i WSS sprawdzono w izolowanej sieci Caddy.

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
| `npm run test:visual` | Powtarzalne kadry i asercje widoczności na tymczasowym serwerze |
| `npm run test:e2e -- --gpu` | Trening, wspinanie, sklep, luneta oraz LAN w Chromium na porcie 4783 |
| `ARENA_URL=http://127.0.0.1:4783 npm run test:office` | Interfejs drużynowy i pomiar rzeczywistej rozgrywki z botami. Bez zmiennej używa nowego, tymczasowego serwera. |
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
