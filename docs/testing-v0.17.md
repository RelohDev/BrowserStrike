# Browser Strike 0.17.0 · załoga i kierowanie eskortą

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.16.0](testing-v0.16.md) · [Odbiór 0.15.0](testing-v0.15.md) · [Odbiór 0.14.0](testing-v0.14.md) · [Odbiór 0.13.0](testing-v0.13.md) · [Odbiór 0.12.0](testing-v0.12.md) · [Odbiór 0.11.0](testing-v0.11.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. W obu wydaniach sprawdzono noc na Wysokiej i Ultra, a także dzień na Ultra. Każdy wariant zmierzono raz. W 0.17.0 zmienił się przede wszystkim tryb ewakuacji. Scena z Diagnostyki nie zawiera eskortowanych osób. Ich wpływ na wydajność można zaobserwować w osobnej próbie z pełnym meczem. Inne źródła zmienności to temperatura komputera, praca przeglądarki poza grą i zmiany w przebiegu rund.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.16.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.16.0 Noc · Ultra 1440p | 32,4 FPS | 19,3 FPS | 35,1 / 49,1 ms | 787 | 118 ms | 32,94 s |
| 0.16.0 Dzień · Ultra 1440p | 34,3 FPS | 21,2 FPS | 35,1 / 35,4 ms | 756 | 152 ms | 30,83 s |
| 0.17.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.17.0 Noc · Ultra 1440p | 33,1 FPS | 19,6 FPS | 35,0 / 48,0 ms | 782 | 152 ms | 32,35 s |
| 0.17.0 Dzień · Ultra 1440p | 34,2 FPS | 20,7 FPS | 34,9 / 35,3 ms | 747 | 135 ms | 30,65 s |

| Profil 0.17.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Noc · Wysoka 1080p | 5401 | 4,30 ms | 13,26 ms | 255 | 1 385 660 |
| Noc · Ultra 1440p | 2976 | 5,50 ms | 63,24 ms | 358 | 1 883 934 |
| Dzień · Ultra 1440p | 3077 | 5,50 ms | 63,12 ms | 355 | 1 883 934 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Nocny mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 36,2 FPS** i **1% low 23,9 FPS**. Czas klatki p95 wyniósł 34,9 ms, a p99 wyniósł 35,3 ms. Odnotowano 498 spadków poniżej 30 FPS przez łącznie 19,18 s. Najdłuższy spadek trwał 102 ms.
- 90 sekund sterowania po restarcie dało 60,89 s aktywnych rund i 2206 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Najdłuższy odstęp między dwiema klatkami wyniósł 65,9 ms. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-17.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Próby w 0.17.0

- **125 testów logiki** z 18 symulowanymi meczami. [Testy eskorty](../tests/escort.test.ts) sprawdzają dojście obu postaci z ich miejsc startowych na trzech rozmiarach Drukarni. Na prostym, pustym odcinku przed strefą ratunkową pracownicy po zatrzymaniu zachowali odstęp od 90,9 do 91 cm. Zmierzono obrót, licznik kroków, wynik, przejście pakietu przez MessagePack i interpolację. Sprawdzono wychylenie karty na piersi przy 24, 36, 60 i 144 FPS w symulacji. Monitor działa przy 60 Hz.
- **Podparcie**. W próbie lądowania po utracie opiekuna przy współrzędnej z = −4,6 m podprogram wyszukujący podparcie zwracał poziom hali. Środek każdego z dwóch sąsiednich stopni zaokrąglał się w inną stronę. Po dodaniu tolerancji 0,0000001 m sprawdzono 156 krawędzi w 12 biegach, w trzech punktach blisko styku i z dwiema wysokościami zapytania. Wszystkie odczyty zwróciły właściwy stopień.
- **80 kadrów na GPU** i [galeria](compare.html#staff17). Dla obu postaci test sprawdza załadowanie skóry i włączenie modelu. Po zmianie położenia samych powiek w prostokącie 117 × 43 zmieniły się 492 piksele w dzień i 444 w nocy powyżej progu sumarycznej różnicy RGB 22. Zbliżenia porównano z dodatkowymi zdjęciami tej samej sceny z kompilacji 0.16.0.
- **Przekazanie eskorty w LAN**. W [teście w Chromium](../tests/handoff.ts) jedna osoba sterowana klawiaturą i myszą oraz trzy połączenia WebSocket zajęły pokój 2 na 2. Po przytrzymaniu E i F gracz odszedł, przywołał pracownika i zatrzymał go ponownie. Sojusznik przejął go za pomocą E i doprowadził do wyjścia. Serwer zapisał ewakuację, a w przeglądarce licznik zmienił się na 1/2. [Kadr z meczu](screens/handoff-17.jpg). Protokół 12 wymaga odświeżenia starszych kart.
- **Tor na Ultra** w Hali 02 przy 1440 × 900. Skrypt przeszedł osiem punktów i zapisał rekord w 12,28 s za dnia oraz 12,32 s nocą. Oba przebiegi obejmowały również oddzielne sprawdzenie pauzy, restartu, tabeli międzyczasów i późniejszego powrotu do pojedynku.
- **Pozostałe próby**. 12 klientów WebSocket, trzy rundy pojedynku 3 do 0, powrót z tokenem, migracja gospodarza i przejęcie bota. Test HTTPS, sesji i WSS z Caddy. Import GLB, kontrola niezgodnej wersji modelu, gra z aktywnym botem, pauza, sterowanie, rozgrywka 6 na 6, obie strony ewakuacji w grze z botami oraz dwie karty LAN. Próby 80 kadrów i WebSocket odbyły się przed dodaniem pola wyboru strony przy starcie z botami. Po tej zmianie przeszły testy logiki, toru i pozostałe próby w przeglądarce, w tym ponowne przekazanie eskorty. Lokalny kontener korzysta z [kopii tylko do odczytu](../README.md) z powodu pełnego dysku maszyny wirtualnej Dockera.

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
