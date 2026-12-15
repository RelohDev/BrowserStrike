# Browser Strike 0.5.0 · raport odbioru technicznego

**14 grudnia 2026 r.** Wersja do zamkniętego testu. Lokalna instancja działa przez Docker Compose. Zakończyły się testy logiki, sieci, importu, grafiki i serwera opisane poniżej. Minimum 30 FPS na komputerach firmy pozostaje do potwierdzenia na tych stanowiskach.

[Uruchomienie](../README.md) · [Próba firmowa](playtest.md) · [Porównanie map](layout.md) · [Próba ciągła](soak.md) · [Zrzuty z gry](art.md#drukarnia-w-silniku-gry) · [Archiwalny raport 0.1](testing-v0.1.md)

## Konfiguracja i sposób pomiaru

Apple M1, zintegrowany GPU Apple M1, 16 GB pamięci współdzielonej, macOS 27.0.1. Node.js 26.9.0. Playwright 1.58.2, Chromium 145.0.7632.6 bez okna, WebGL 2 przez ANGLE Metal. Okno pomiarowe 1920 × 1080. Próby przeglądarkowe uruchamiano kolejno. Częstotliwość prezentacji około 60 Hz ogranicza ten pomiar. Nie wyznaczono maksymalnego FPS powyżej odświeżania.

- **Scena kontrolna** z menu Diagnostyka odtwarza po 5 s rozgrzewki przez 90 s animacje jedenastu postaci, widok pierwszoosobowy, efekty, dwie chmury dymu i szybkie obroty kamery. Dane są syntetyczne. Próba pomija sieć, serwer, fizykę, dźwięk i interfejs meczu. Trzy przebiegi Wysokiej pochodzą z integracji 0.5.0 przed końcową korektą napisów i wyglądu upuszczonych przedmiotów.
- **Mecz** to Drukarnia 6 na 6, ewakuacja, jeden klient Chromium ze sterowaniem skryptowym, 11 aktywnych botów, HUD, radar, Web Audio i lokalny serwer z Compose. Przed pomiarem drugi klient wszedł do lobby i wyszedł. Po restarcie przez gospodarza test zadaje wejścia przez 90 sekund. Eksport obejmuje aktywne rundy, również widok obserwatora. Pomija zakupy, przerwy i pauzę.
- Średnia FPS wynika z liczby pomiarów i łącznego czasu. **1% low** to 1000 podzielone przez średni czas najwolniejszego 1% klatek w ms. Percentyle liczy się po czasach klatek. Jeden spadek to ciąg klatek przekraczających 33,33 ms z tolerancją 0,25 ms dla kwantyzacji czasu. Nakładka pokazuje ostatnie 3600 próbek, eksport maksymalnie 36 000.

## Wydajność klienta

| Scena i ustawienia | Średnia FPS | 1% low | p95 / p99 klatki | Spadki <30 FPS | Najdłuższy / łącznie |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kontrolna 1080p Wysoka, 1 | 60,0 | 53,6 | 18,3 / 18,6 ms | 0 | 0 / 0 ms |
| Kontrolna 1080p Wysoka, 2 | 60,0 | 53,6 | 18,4 / 18,6 ms | 0 | 0 / 0 ms |
| Kontrolna 1080p Wysoka, 3 | 60,0 | 53,6 | 18,3 / 18,6 ms | 0 | 0 / 0 ms |
| Kontrolna 720p Niska, wydanie | 60,0 | 53,6 | 18,3 / 18,6 ms | 0 | 0 / 0 ms |
| Mecz 1080p Wysoka, po rozdzieleniu pomiarów | 60,0 | 53,6 | 18,3 / 18,6 ms | 0 | 0 / 0 ms |
| Mecz 1080p Wysoka, wydanie | 60,0 | 53,6 | 18,3 / 18,6 ms | 0 | 0 / 0 ms |

W trzech przebiegach kontrolnych 1080p p95 czasu pracy CPU przy rysowaniu wyniósł 3,2 / 3,3 / 3,1 ms, a czas GPU p95 z zapytań WebGL wyniósł 7,19 / 7,27 / 7,31 ms. Największe liczniki jednej klatki to 121 wywołań rysowania i 297 668 raportowanych trójkątów łącznie z dodatkowymi przebiegami renderera.

W pierwszej próbie interfejsu do próbek trafiła także rozgrzewka i wykonywanie zrzutów. Średnia z 3838 pomiarów wyniosła 59,8 FPS, 1% low 40,7, p95/p99 18,3/18,6 ms. Wystąpił jeden odstęp 250 ms między klatkami. Dokładnej przyczyny tego odstępu nie ustalono. Przycisk restartu zeruje teraz wcześniejsze próbki gospodarza. W kolejnym przebiegu zapisano 3623 odstępy w 60,38 s aktywnej gry. Wyniki z obu prób zachowano osobno.

W wersji końcowej na 90 s sterowania po restarcie przypadało 49,65 s aktywnych rund i 2979 odstępów między klatkami. Świeży profil osiągnął stan menu online z załadowanymi fontami po 103,3 ms. Suma raportowanych transferów zasobów do tego momentu wyniosła 530 646 B. Czas od pierwszego kliknięcia wejścia do lobby, z automatycznym wypełnieniem pseudonimu, wyniósł 1265 ms. To wartości lokalne z pojedynczego wejścia. Po wejściu do gry dociągane są kolejne zasoby. W końcowej próbie kontrolnej 720p zmierzono p95 CPU 2,80 ms i GPU 2,34 ms, maksymalnie 102 wywołania i 178 570 trójkątów.

## Serwer i synchronizacja

[Próba obciążeniowa](../tools/bench.ts) obejmuje trzy przyspieszone symulacje po 108 000 kroków, po 30 minut czasu symulacji na wariant. Przerwy były skrócone. Pomiar obejmuje grę, boty, nawigację oraz kodowanie komunikatów. Oszacowanie ruchu mnoży rozmiar danych przez liczbę skryptowych odbiorców, bez nagłówków TCP, WebSocket i TLS oraz kosztu transmisji. Zdarzenia prywatne mogą trafić do mniejszej liczby klientów w meczu.

| Wejścia skryptowe + boty | p95 kroku | p99 kroku | Kroki >16,67 ms | Najdłuższa seria przekroczeń | Mb/s wychodzących |
| --- | ---: | ---: | ---: | ---: | ---: |
| 12 + 0 | 0,490 ms | 0,863 ms | 4 | 1 | 5,36 |
| 6 + 6 | 0,358 ms | 0,642 ms | 1 | 1 | 2,80 |
| 1 + 11 | 0,310 ms | 0,480 ms | 1 | 1 | 0,50 |

Każdy wariant przeszedł progi testu serwera. P95 nie przekroczył 5 ms, p99 pozostał poniżej 8 ms, przekroczenia dotyczyły mniej niż 0,1% kroków i żadne dwa nie wystąpiły kolejno.

[Próba w czasie rzeczywistym](soak.md) trwała 12 minut. Jeden klient WebSocket i 11 botów ukończyli 13 rund oraz dwa mecze. Po każdym zakończonym meczu rozpoczął się rewanż. Połączenie pozostało otwarte, tempo wynosiło 60,00 kroków/s oraz 30,01 ramek stanu/s. Lokalny RTT p95 wyniósł 1,02 ms. Najdłuższy odstęp między stanami wyniósł 155,58 ms. Ostatnie potwierdzenie wejścia było zgodne z wysłanym numerem 9117.

## Co zweryfikowano

- **39 z 39** testów przeszło bez pominięć przy włączonych pełnych próbach map. Porównanie 30/60 FPS dla identycznych wejść dało takie same pozycje, prędkości i zdarzenia. Oba powiększenia i powrót mają zgodny przebieg pola widzenia we wspólnych punktach czasu. Sprawdzono kontakt ze ścianą, kucanie, stopień, skok, schody, oszklenie, ślizg i brak powtarzanych kroków po zatrzymaniu.
- **Gra drużynowa** przeszła testy sześciu rund z zakupami, nagrodami i zmianą stron. Sprawdzono m.in. remis, zwycięstwo obu stron, czas, eliminacje, aktywację i odzyskanie modułu, rozbrojenie oraz rozłączenie z przedmiotem. [18 symulowanych meczów](layout.md) obejmowało 84 rundy w trzech rozmiarach. W 26 z 44 rund ewakuacji oboje zakładnicy dotarli do wyjścia.
- **12 gniazd WebSocket** otrzymało potwierdzenia wejść i aktualny stan, trzynaste połączenie nie zdobyło miejsca. Pseudonimy zostały rozróżnione. Odrzucono obcy Origin. Przetestowano rezerwację, powrót, uprawnienia gospodarza, zmianę gospodarza i przejęcie bota przez nowo przybyłego od kolejnej rundy.
- **Trzy kolejne rundy bez odświeżenia** mają dwa niezależne wyniki. Klienci WebSocket na Hali 02 pokazali 1–0, 2–0, 3–0 oraz wznowienie po rozłączeniu w czwartej rundzie. Dwa profile Chromium na syntetycznej mapie GLB pokazały 1–0, 1–1, 2–1 i wspólny początek czwartej rundy. Wszystko na jednym Macu.
- **Przeglądarka z Compose** przeszła trening, zdobycie punktu przez aktywnego bota i gracza, pauzę, Tab, zakupy, lunetę, lobby, wybór drużyn, rozgrzewkę, restart, pancerz i hełm. Test sprawdził równoczesną widoczność radaru i statystyk. Nie zarejestrowano zewnętrznych żądań HTTP klienta w tych scenariuszach. Sprawdzono ładowanie lokalnej muzyki, dekodowanie i przejścia. [Pomiary audio](music.md).
- **12 ujęć kontrolnych** objęło hale, oznaczenia, biuro, galerię, przeszklony most, modele na ziemi i dym. We wszystkich czterech profilach jakości renderer ukrył postać oraz obrys w dymie. Obraz weryfikowano również na zrzutach z silnika.
- **Import** objął pięć wbudowanych map i [syntetyczny pokój](maps.md) z przejściem. Test załadował nową paczkę przez lokalny serwer, otworzył pojedynek i lobby 2 na 2. Kontrola wadliwych danych objęła sumy GLB, nawigacji, znaczników i wersję schematu. Zapis „Niezgodna suma modelu GLB” stanowi oczekiwany wynik próby celowo uszkodzonej kopii.
- **Docker** przeszedł walidację obu konfiguracji, budowę i kontrolę zdrowia na porcie 4783. Osobno zweryfikowano utworzenie skrótu hasła i prawa 0600 przy pomocy skryptu uruchomionego na losowych danych w katalogu tymczasowym. Próba dwóch tymczasowych kontenerów z Caddy bez publikacji portów potwierdziła lokalny certyfikat, odrzucenie złego hasła, sesję i wejście przez WSS. Podczas ponownej kompilacji limit dysku Docker Desktop został osiągnięty. Po zwolnieniu 439,9 MB z dziewięciu wpisów pamięci podręcznej pierwszej kompilacji gry budowa powiodła się. Po testach usunięto także 143 MB tymczasowych warstw z trzech wcześniejszych kompilacji Browser Strike. Przed następną większą aktualizacją sprawdź wolne miejsce w Docker Desktop.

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
| `npm run test:graphics -- --gpu` | Samo renderowanie 720p. Dla trzech powtórzeń w 1080p poprzedź polecenie `ARENA_QUALITY=2 ARENA_RUNS=3`. |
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
