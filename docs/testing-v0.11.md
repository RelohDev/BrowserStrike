# Browser Strike 0.11.0 · grafika, fizyka i wydajność

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. W obu wydaniach sprawdzono noc na Wysokiej i Ultra, a także dzień na Ultra. Każdy wariant zmierzono raz. Wersja 0.11.0 ma dodatkową animację nóg i cień własnej sylwetki. Sieć, dźwięk, interfejs i logika meczu są w tej próbie wyłączone.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.10.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.10.0 Noc · Ultra 1440p | 39,5 FPS | 26,1 FPS | 34,6 / 35,2 ms | 620 | 84 ms | 22,03 s |
| 0.10.0 Dzień · Ultra 1440p | 38,7 FPS | 26,6 FPS | 34,8 / 35,3 ms | 671 | 85 ms | 24,36 s |
| 0.11.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,4 / 18,7 ms | 0 | 0 ms | 0,00 s |
| 0.11.0 Noc · Ultra 1440p | 39,7 FPS | 27,4 FPS | 34,5 / 35,1 ms | 638 | 101 ms | 22,99 s |
| 0.11.0 Dzień · Ultra 1440p | 38,1 FPS | 27,0 FPS | 34,7 / 35,3 ms | 683 | 119 ms | 25,11 s |

| Profil 0.11.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Noc · Wysoka 1080p | 5401 | 4,10 ms | 12,28 ms | 243 | 1 270 334 |
| Noc · Ultra 1440p | 3574 | 4,60 ms | 53,35 ms | 317 | 1 415 574 |
| Dzień · Ultra 1440p | 3427 | 4,20 ms | 56,17 ms | 314 | 1 415 574 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Nocny mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 43,7 FPS** i **1% low 27,1 FPS**. Czas klatki p95 wyniósł 34,4 ms, a p99 wyniósł 35,1 ms. Odnotowano 323 spadków poniżej 30 FPS przez łącznie 11,19 s. Najdłuższy spadek trwał 68 ms.
- 90 sekund sterowania po restarcie dało 55,55 s aktywnych rund i 2425 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Najdłuższy odstęp w aktywnej rundzie wyniósł 49,7 ms. Poprzedni przestój 334,1 ms z 0.10.0 nie powtórzył się. Jedna próba nie rozstrzyga jego przyczyny. Chromium zarejestrowało również dwie długie klatki animacji na całej stronie w czasie próby, niezależnie od fazy gry. Obie miały zerowy czas blokowania. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-11.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Co sprawdzono w 0.11.0

- **86 testów** obejmuje 18 symulowanych meczów, sprawdzanie stóp przy ścianie i na stopniach oraz 372 kombinacje kierunku, ugięcia i ustawienia obu nóg. Próba serwera objęła słyszalny bieg, chód i skradanie oraz odtworzenie ruchu z pakietu podczas skoku i ślizgu. Rapier nadal wypisuje ostrzeżenie o sposobie inicjalizacji.
- **58 kadrów** w Chromium na M1. W wycinku 565 × 308 pikseli porównano scenę po ukryciu i przywróceniu wybranego obiektu. Próg sumy bezwzględnych różnic w kanałach RGB wynosił 52. Przy włączaniu nóg zmieniło się od 10 138 do 41 728 próbek, przy włączeniu cienia 7524, a przy włączeniu śladów mokrych butów 709. Sprawdzono cztery profile, widoczność w dymie i porównania dzień–noc.
- Próba zmiany kierunku patrzenia po ślizgu ujawniła utrzymywanie starej osi pionowej kamery. Wartość bezwzględna różnicy między zmierzoną a oczekiwaną składową pionową prawej osi kamery wyniosła 0,0972. Po aktualizacji osi przy każdym obrocie w tej samej próbie na schodach różnica wyniosła zero. Próg kontroli dla wszystkich kadrów wynosi 0,001.
- Dla wydania z protokołem 8 sprawdzono 12 klientów WebSocket, trzy rundy pojedynku, odzyskanie miejsca i wyniku, nocne lobby, rezerwację miejsca, zastąpienie bota w drugiej rundzie i zmianę gospodarza. Próba mapy GLB objęła pojedynek, lobby 2 na 2 oraz odrzucenie pliku o niezgodnej sumie kontrolnej.
- Kompilację uruchomiono w lokalnym kontenerze na porcie 4783. Próba w Chromium objęła grę z botem, wspinanie, ślizg, zmianę dnia na noc, zakupy, mecz drużynowy, powrót do dnia, trening i dwóch klientów. HTTPS z logowaniem i WSS sprawdzono w izolowanej sieci Caddy.
- Test meczu zapisuje też lokalnie `test-results/office-timing.json`. Przy obsługiwanych zdarzeniach Chromium zestawia odstępy dłuższe niż 67 ms z długimi zadaniami głównego wątku i długimi klatkami animacji. Współwystępowanie zdarzeń samo w sobie nie rozstrzyga przyczyny.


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
