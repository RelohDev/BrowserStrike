# Browser Strike 0.8.0 · grafika, fizyka i wydajność

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. Każdy z dwóch porównywanych profili 0.8.0 zmierzono raz po końcowych zmianach. Sieć, dźwięk, interfejs i logika meczu są w tej próbie wyłączone.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.7.0 Wysoka 1080p | 60,0 FPS | 53,4 FPS | 18,4 / 18,7 ms | 0 | 0 ms | 0,00 s |
| 0.7.0 Ultra 1440p | 38,7 FPS | 26,9 FPS | 34,8 / 35,3 ms | 652 | 102 ms | 23,52 s |
| 0.8.0 Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,4 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.8.0 Ultra 1440p | 38,2 FPS | 25,3 FPS | 34,9 / 35,3 ms | 711 | 117 ms | 26,35 s |

| Profil 0.8.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wysoka 1080p | 5401 | 3,90 ms | 11,93 ms | 236 | 1 057 632 |
| Ultra 1440p | 3436 | 4,30 ms | 55,68 ms | 309 | 1 202 680 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

W scenie kontrolnej na Ultra wystąpił odstęp 116,7 ms po pojawieniu się pierwszego dymu w 10,27 s próby. CPU zajęło wówczas 103,5 ms. W 0,25 s, w pobliżu zapisu zrzutu ekranu, odstęp wyniósł 84,5 ms. Na Wysokiej wszystkie odstępy mieściły się w progu 33,58 ms.

## Mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 41,3 FPS** i **1% low 24,3 FPS**. Czas klatki p95 wyniósł 34,6 ms, a p99 wyniósł 35,3 ms. Odnotowano 365 spadków poniżej 30 FPS przez łącznie 13,07 s. Najdłuższy spadek trwał 84 ms.
- 90 sekund sterowania po restarcie dało 51,75 s aktywnych rund i 2135 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Podczas porównań z 0.7.0 udało się powtórzyć dwa przestoje rzędu 90 ms. Dotyczyły pierwszego użycia wariantów shaderów dla skalowanych drobin i cienia pod postacią. Po wyeliminowaniu tych wariantów w krótszej próbie najdłuższa z 669 klatek trwała 51,1 ms. W pomiarze końcowym najdłuższy pojedynczy odstęp wyniósł 51,3 ms. Przez 83,6 ms kilka kolejnych klatek przekraczało próg 33,58 ms. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-08.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Co sprawdzono w 0.8.0

- Kompilację klienta, typy i **67 testów** z aktywnym zestawem 18 symulowanych meczów. Testy obejmują ruch, wspinanie, upadki, wszystkie mapy, zachowanie botów, zasady rund, przeliczenie światła i upuszczanie przedmiotów. Rapier nadal wypisuje ostrzeżenie o parametrach inicjalizacji.
- **34 kadry** w Chromium na M1. Sprawdzono cztery profile, widoczność w dymie, ukrycie obrysu, wszystkie wbudowane mapy i odrębną próbę umyślnie uszkodzonych danych oświetlenia. W ostatniej próbie pozostało światło analityczne. Sprawdzono wczytanie i sterowanie suwakiem galerii dla czterech scen i obu ustawień lewego kadru.
- Zatrzymanie i wznowienie przesuwu papieru w pauzie. Dla trzech przedmiotów zweryfikowano spadanie, jedno wywołanie dźwięku dla każdego pierwszego kontaktu, pauzę oraz brak obrotu pozostałych po zabraniu jednego z nich. Liczbę wywołań sprawdza automat. Odsłuch wymaga oceny przez gracza.
- Zgodność paczki GLB w pojedynku i lobby 2 na 2 oraz odrzucenie uszkodzonej kopii przez klienta. Próby WebSocket objęły 12 połączeń, zgodny wynik po trzech rundach, rezerwację miejsca, zastąpienie bota i migrację gospodarza.
- Lokalny kontener 0.8.0 na porcie 4783 przeszedł sprawdzanie stanu. Test w Chromium z GPU potwierdził punkt bota, wspinanie sterowane klawiaturą i zejście, pauzę, drużyny, zakupy, trening i wejście dwóch klientów. HTTPS, logowanie i WSS działały przez Caddy w osobnej sieci kontenerów. Docker Desktop zgłaszał 0 B wolnego miejsca wewnątrz dysku maszyny wirtualnej przed kompilacją. Kompilacja zakończyła się prawidłowo. Warto zwiększyć limit dostępnego miejsca w Docker Desktop.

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
