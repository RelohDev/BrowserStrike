# Browser Strike 0.14.0 · tor przeszkód i testy rozgrywki

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.13.0](testing-v0.13.md) · [Odbiór 0.12.0](testing-v0.12.md) · [Odbiór 0.11.0](testing-v0.11.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Tor przeszkód w Hali 02

[Próba w przeglądarce](../tests/course.ts) z nowym profilem na Apple M1, w Chromium z Metal w oknie 1440 × 900. Gra wybrała Ultra. Test najpierw używa W, Spacji, V, Tab, Esc i R. Sprawdza zatrzymanie czasu podczas pauzy. Drugi bieg to osiem kolejnych punktów, w tym zawrócenie i skok. Skrypt odczytuje strzałkę i wskazówki na ekranie, a następnie wysyła zdarzenia klawiatury i myszy. Po ukończeniu sprawdza zapis ośmiu międzyczasów, ponowny start i powrót interfejsu pojedynku.

| Oświetlenie | Pierwsza wspinaczka | Ślizg | Meta | Próbki animacji na sekundę |
| --- | ---: | ---: | ---: | ---: |
| Dzień | 1,58 s | 2,68 s | 12,22 s | 56,0 |
| Noc | 1,58 s | 2,75 s | 12,25 s | 59,6 |

Dwie pierwsze kolumny czasowe dotyczą próby przed restartem, meta i częstotliwość wywołań `requestAnimationFrame` dotyczą pełnego biegu po restarcie. To krótkie testy obsługi. Poprzedni pełny [pomiar porównawczy grafiki](testing-v0.13.md) obejmuje trzy sceny kontrolne po 90 sekund. Wyniki toru i Drukarni dotyczą innego obciążenia.

[Start](screens/course-start-night.jpg) · [Przejście do trzeciego punktu](screens/course-turn.jpg) · [Wynik końcowy](screens/course-finish.jpg)

## Co sprawdzono w 0.14.0

- **102 testy**, w tym 18 symulowanych meczów oraz [pięć testów nowego trybu](../tests/course.test.ts). Sprawdzono obie pozycje startowe, trzy tempa rywala, kolejność i wysokość punktów, rozpoznanie ślizgu i skoku, oczekiwanie bota na mecie, remis dokładnie przy upływie 90 sekund, pauzę i reset. Gra korzysta nadal z protokołu 9. Dodatkowe pole zawiera czas i dwa zestawy międzyczasów.
- **70 ujęć** z akceleracją GPU. [Bieg za dnia](screens/runner.jpg) i [bieg nocny](screens/night-runner.jpg) sprawdzają widoczność dłoni oraz oznaczeń. Kolejne ujęcia wracają do zwykłego widoku. Poprawiono inicjalizację ekranu zegarka ukrytego w trakcie biegu. Zweryfikowano również lokalną galerię.
- **Serwer i sieć**. 12 klientów WebSocket, trzy rundy pojedynku, wznowienie sesji, przydział miejsc i przekazanie roli gospodarza. HTTPS, logowanie i gra przez WSS w tymczasowej sieci Caddy i Node. Lokalna wersja jest dostępna na adresie zwrotnym komputera.
- **Próba w Chromium**. Pojedynek z aktywnym botem, pauza, wielokrotna zmiana trybu, poruszanie się, ślizg, wspinaczka, ekran wyposażenia, rozgrywka 6 na 6, powiększenie, dwie karty LAN i rozróżnianie pseudonimów. Import przygotowanej mapy GLB i odrzucenie niezgodnej wersji modelu.

## Mecz nocny w pełnej Drukarni

[Ujęcie z meczu](screens/match-14.jpg). Apple M1, Chromium z Metal, Ultra 2560 × 1440 w oknie 1920 × 1080, ewakuacja 6 na 6, jedna postać sterowana przez test i 11 botów. Próba trwała 90 sekund po restarcie i zawierała 51,79 s aktywnych rund. Pomiary wykluczają pauzę, czas przed startem i przerwy między rundami. Uwzględniają obserwowanie innych graczy.

| Wersja | Średnia | 1% low | p95 / p99 czasu klatki | Najdłuższy odstęp |
| --- | ---: | ---: | ---: | ---: |
| 0.13.0 | 42,1 FPS | 27,1 FPS | 34,5 / 35,2 ms | 51,4 ms |
| 0.14.0 | 41,6 FPS | 22,7 FPS | 34,6 / 35,3 ms | 99,1 ms |

Seria 0.14.0 obejmuje 2155 odstępów. Jeden przekroczył 67 ms, przy kroku 3270. Rejestr wskazał 8,9 ms pracy procesora przy poprzedniej klatce i zero nowych kompilacji shaderów. Przyczyna tego opóźnienia pozostaje nieustalona. Czas poniżej progu 30 FPS wyniósł 11,70 s. Wskaźnik 1% low to odwrotność średniego czasu najwolniejszego 1% klatek. Zmienność scenariusza meczu i systemu może wpływać na wynik pojedynczej próby.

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
