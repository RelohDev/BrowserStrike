# Browser Strike 0.7.0 · grafika, fizyka i wydajność

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. Każdy z dwóch porównywanych profili 0.7.0 zmierzono raz po końcowych zmianach. Sieć, dźwięk, interfejs i logika meczu są w tej próbie wyłączone.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.6.0 Wysoka 1080p | 60,0 FPS | 53,6 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.6.0 Ultra 1440p | 40,2 FPS | 26,1 FPS | 34,6 / 35,2 ms | 646 | 101 ms | 22,78 s |
| 0.7.0 Wysoka 1080p | 60,0 FPS | 53,4 FPS | 18,4 / 18,7 ms | 0 | 0 ms | 0,00 s |
| 0.7.0 Ultra 1440p | 38,7 FPS | 26,9 FPS | 34,8 / 35,3 ms | 652 | 102 ms | 23,52 s |

| Profil 0.7.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wysoka 1080p | 5401 | 3,90 ms | 11,66 ms | 222 | 1 011 840 |
| Ultra 1440p | 3479 | 3,90 ms | 55,64 ms | 287 | 1 130 092 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 41,5 FPS** i **1% low 23,3 FPS**. Czas klatki p95 wyniósł 34,7 ms, a p99 wyniósł 35,2 ms. Odnotowano 390 spadków poniżej 30 FPS przez łącznie 13,77 s. Najdłuższy spadek trwał 101 ms.
- 90 sekund sterowania po restarcie dało 54,03 s aktywnych rund i 2244 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- We wcześniejszej próbie wystąpiła jedna klatka trwająca 368 ms. Wprowadzono rejestr wolnych klatek w pliku eksportowanym z menu pauzy. W pomiarze końcowym dwie klatki przekroczyły 67 ms. Trwały 85,4 i 101,4 ms przy 86 i 93 ms na procesorze, bez nowych kompilacji shaderów. Przyczyna wcześniejszego przestoju pozostaje niepotwierdzona. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-07.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Co sprawdzono w 0.7.0

- `npm run build` i `BS_LAYOUT_TRIALS=1 npm test` zakończone poprawnie. Wszystkie 60 testów przeszło, w tym 18 symulowanych meczów. Dodatkowo [36 meczów z modułem](layout.md) porównuje składy z człowiekiem bez wejść i samymi botami.
- Wejście na skrzynię sprawdzono w 198 podejściach, dla których gra wyświetliła podpowiedź. Osobne próby obejmują przerwanie, narożniki, sufit, odtworzenie ruchu oraz powrót bota z modułem z czterech trudno dostępnych miejsc. W Chromium sprawdzono wejście sterowane klawiaturą i powrót na posadzkę na podstawie współrzędnej pionowej.
- Protokół 6 przesyła stan podciągania na skrzynię. Karty korzystające ze starego klienta trzeba odświeżyć. Upadek po eliminacji jest wizualny. Testy obejmują stały krok 120 Hz, różne odstępy między klatkami, długość segmentów, kontakt ze stopniem, ścianą i podłożem, stabilizację pozycji i zatrzymywanie obliczeń.
- Kontrola w Chromium obejmuje 29 kadrów, w tym dym i obrysy we wszystkich profilach, strój z bliska, styk dłoni z krawędzią, upadek i powrót do gry. Sprawdzono cztery pary obrazów i działanie suwaka w galerii.
- Próby sieciowe objęły 12 połączeń, zgodny wynik po trzech rundach pojedynku, przekazanie miejsca, migrację gospodarza i powrót do lobby. Próba importu obejmowała pojedynek, grę 2 na 2 oraz odrzucenie uszkodzonej kopii GLB.

Testy tego wydania wykonano bezpośrednio w Node na Macu. [Poprzedni raport](testing-v0.6.md) zawiera wyniki kontenera i Caddy. System plików Docker Desktop podczas prac nad 0.7.0 pokazywał 0 B wolnego miejsca.

## Jak odtworzyć próby

Do testów programistycznych użyj Node 26, `npm ci`, `npm run build` i jednorazowo `npx playwright install chromium`. Testy lokalnej instancji wykonuj bez równoczesnej sesji graczy. Przed pomiarami pozostaw przeglądarkę na pierwszym planie, wyłącz inne zadania GPU i zanotuj renderer. Polecenia powtarzające testy z portem 4783 zakładają działające [lokalne Compose](../README.md#na-tym-macu-przez-docker-compose).

| Polecenie | Zakres |
| --- | --- |
| `npm run check` i `npm run build` | TypeScript i kompilacja do katalogu `dist` |
| `BS_LAYOUT_TRIALS=1 npm test` | Wszystkie testy logiki i 18 meczów. Bez zmiennej środowiskowej pomijany jest dłuższy test układu. |
| `npm run audit:mission -- 6` | 36 meczów misji z nieruchomym klientem i bez niego. |
| `npm run validate` i `npm run test:map` | Siatki poziomów, paczka pokoju, klient GLB i uszkodzona kopia |
| `npm run test:net`, `npm run test:duel`, `npm run test:lobby` | Lokalne serwery tymczasowe, 12 gniazd, trzy rundy i przejęcie miejsca |
| `npm run test:pair` | Dwa profile Chromium i trzy rundy na syntetycznej mapie na osobnym porcie |
| `npm run test:visual` | Powtarzalne kadry i asercje widoczności na tymczasowym serwerze |
| `npm run test:e2e -- --gpu` | Trening, wspinanie, sklep, luneta oraz LAN w Chromium na porcie 4783 |
| `ARENA_URL=http://127.0.0.1:4783 npm run test:office` | Interfejs drużynowy i pomiar rzeczywistej rozgrywki z botami. Bez zmiennej używa nowego, tymczasowego serwera. |
| `npm run test:graphics -- --gpu` | Domyślnie 720p. Dla Wysokiej poprzedź polecenie `ARENA_QUALITY=2`, dla Ultra `ARENA_QUALITY=3`. |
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
