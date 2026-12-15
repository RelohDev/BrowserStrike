# Browser Strike 0.6.0 · grafika, ruch i wydajność

**14 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. Każdy z dwóch porównywanych profili 0.6.0 zmierzono raz po końcowych zmianach. Sieć, dźwięk, interfejs i logika meczu są w tej próbie wyłączone.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Najdłuższy spadek poniżej 30 FPS |
| --- | ---: | ---: | ---: | ---: |
| 0.5.0 Wysoka 1080p, pierwsza próba | 60,0 FPS | 53,6 FPS | 18,3 / 18,6 ms | 0 ms |
| 0.6.0 Wysoka 1080p | 60,0 FPS | 53,6 FPS | 18,3 / 18,6 ms | 0 ms |
| 0.6.0 Ultra 1440p | 40,2 FPS | 26,1 FPS | 34,6 / 35,2 ms | 101 ms |

Wysoka dała 5401 odstępów między klatkami. Ultra dało 3615 odstępów i 646 odcinków poniżej 30 FPS. W łącznym czasie 22,78 s klatki przekraczały 33,33 ms z tolerancją 0,25 ms. Liczba odcinków zależy od rytmu odświeżania. „1% low” to odwrotność średniego czasu najwolniejszego 1% klatek, wyrażona w FPS.

| Profil 0.6.0 | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: |
| Wysoka | 3,80 ms | 11,20 ms | 227 | 856 578 |
| Ultra | 3,90 ms | 52,27 ms | 292 | 973 138 |

Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Wstępny test Ultra z rozpraszaniem w pełnej rozdzielczości dał 34,1 FPS średnio i 17,5 FPS dla 1% low. Między pomiarami zmieniły się też modele i dym, więc różnica obejmuje cały zestaw zmian.

## Mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 42,6 FPS** i **1% low 21,5 FPS**. Czas klatki p95 wyniósł 34,5 ms, a p99 wyniósł 35,1 ms. Najdłuższy spadek poniżej 30 FPS trwał 235 ms.
- 90 sekund sterowania po restarcie dało 58,13 sekundy aktywnych rund i 2475 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Zrzut z rozgrywki z interfejsem znajduje się [tutaj](screens/match.jpg). Klatki z pełnego meczu mają inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Sprawdzenie sterowania i sieci

- `npm run build` i `BS_LAYOUT_TRIALS=1 npm test` przeszły. Wszystkie 46 testów zakończyło się pomyślnie. Nowe próby obejmują skok przy krawędzi, skok zlecony tuż przed kontaktem, bezwładność, sprężyny kamery, przelot drobin i pole światła. Testy deterministyczne sprawdzają różne odstępy czasu bez uruchamiania GPU.
- Serwer i predykcja klienta używają tego samego kroku 60 Hz. Model zapamiętuje cztery kroki tolerancji po zejściu z krawędzi i pięć kroków na zrealizowanie naciśnięcia przed lądowaniem. Przytrzymanie klawisza nie dodaje kolejnych skoków. Protokół 5 przenosi te liczniki i siłę kontaktu. Wszystkie karty powinny korzystać z aktualnego klienta.
- Testy WebSocket potwierdziły obsługę 12 klientów, zgodny wynik po trzech rundach pojedynku oraz przejęcie postaci bota, migrację gospodarza i powrót w lobby.
- Kontrola wizualna obejmuje 22 kadry, w tym widoczność postaci oraz ukrycie obrysu za dymem we wszystkich czterech profilach.
- Przeglądarka przeszła też test lokalnej galerii, ładowania par zdjęć i obsługi suwaka klawiaturą. Potwierdzono wybór efektów dla poszczególnych profili.
- Próba importu potwierdziła pięć wbudowanych map, dodatkowy pokój GLB, jego uruchomienie w pojedynku i lobby oraz oczekiwane odrzucenie uszkodzonej kopii.
- Lokalny kontener 0.6.0 przeszedł sprawdzenie stanu na porcie 4783. Próba w Chromium z GPU potwierdziła punkt aktywnego bota, pauzę, rozgrywkę drużynową, zakupy, trening z przybliżeniem i wejście dwóch klientów do pokoju. Przejście HTTPS, sesję i WSS sprawdzono w izolowanej sieci Docker przez Caddy. System plików Docker Desktop podczas aktualizacji raportował 100% zajętości. Kompilacja zakończyła się prawidłowo. Przed kolejną rozbudową warto zwiększyć limit dysku w Docker Desktop.

## Jak odtworzyć próby

Do testów programistycznych użyj Node 26, `npm ci`, `npm run build` i jednorazowo `npx playwright install chromium`. Testy lokalnej instancji wykonuj bez równoczesnej sesji graczy. Przed pomiarami pozostaw przeglądarkę na pierwszym planie, wyłącz inne zadania GPU i zanotuj renderer. Polecenia powtarzające testy z portem 4783 zakładają działające [lokalne Compose](../README.md#na-tym-macu-przez-docker-compose).

| Polecenie | Zakres |
| --- | --- |
| `npm run check` i `npm run build` | TypeScript i kompilacja do katalogu `dist` |
| `BS_LAYOUT_TRIALS=1 npm test` | Wszystkie testy logiki i 18 meczów. Bez zmiennej środowiskowej pomijany jest dłuższy test układu. |
| `npm run validate` i `npm run test:map` | Siatki poziomów, paczka pokoju, klient GLB i uszkodzona kopia |
| `npm run test:net`, `npm run test:duel`, `npm run test:lobby` | Lokalne serwery tymczasowe, 12 gniazd, trzy rundy i przejęcie miejsca |
| `npm run test:pair` | Dwa profile Chromium i trzy rundy na syntetycznej mapie na osobnym porcie |
| `npm run test:visual` | Powtarzalne kadry i asercje widoczności na tymczasowym serwerze |
| `npm run test:e2e -- --gpu` | Trening, sklep, luneta oraz LAN w Chromium na porcie 4783 |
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
