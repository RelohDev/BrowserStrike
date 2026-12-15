# Browser Strike 0.13.0 · grafika, fizyka i wydajność

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.12.0](testing-v0.12.md) · [Odbiór 0.11.0](testing-v0.11.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. W obu wydaniach sprawdzono noc na Wysokiej i Ultra, a także dzień na Ultra. Każdy wariant zmierzono raz. Wersja 0.13.0 wprowadza wyposażenie biura, ślady na szkle i zmianę sposobu wygaszania sylwetki po upadku. Sieć, dźwięk, interfejs i logika meczu są w tej próbie wyłączone.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.12.0 Noc · Wysoka 1080p | 60,0 FPS | 53,6 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.12.0 Noc · Ultra 1440p | 37,9 FPS | 25,3 FPS | 34,8 / 35,3 ms | 684 | 135 ms | 25,42 s |
| 0.12.0 Dzień · Ultra 1440p | 36,1 FPS | 24,4 FPS | 34,9 / 35,3 ms | 731 | 119 ms | 28,56 s |
| 0.13.0 Noc · Wysoka 1080p | 60,0 FPS | 53,6 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.13.0 Noc · Ultra 1440p | 37,6 FPS | 26,6 FPS | 34,7 / 35,3 ms | 675 | 102 ms | 24,94 s |
| 0.13.0 Dzień · Ultra 1440p | 36,0 FPS | 24,4 FPS | 34,8 / 35,3 ms | 696 | 117 ms | 26,65 s |

| Profil 0.13.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Noc · Wysoka 1080p | 5401 | 4,30 ms | 12,82 ms | 242 | 1 326 996 |
| Noc · Ultra 1440p | 3383 | 4,80 ms | 56,86 ms | 337 | 1 798 962 |
| Dzień · Ultra 1440p | 3243 | 5,00 ms | 59,61 ms | 334 | 1 798 962 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Nocny mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 42,1 FPS** i **1% low 27,1 FPS**. Czas klatki p95 wyniósł 34,5 ms, a p99 wyniósł 35,2 ms. Odnotowano 373 spadków poniżej 30 FPS przez łącznie 13,22 s. Najdłuższy spadek trwał 69 ms.
- 90 sekund sterowania po restarcie dało 60,61 s aktywnych rund i 2552 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Najdłuższy odstęp trwał 51,4 ms. Nie było ani jednego odstępu dłuższego niż 67 ms, w tym w okolicy kroku 1272. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-13.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Co sprawdzono w 0.13.0

- **97 testów** obejmuje 18 symulowanych meczów oraz próbę wślizgu po skoku, jego anulowanie, odtwarzanie ruchu z pakietu i zgodność czasu rozpoczęcia manewru. W symulacji sprawdzono też oba kierunki kontaktu z każdą szybą Drukarni i Drukarni Średniej. Rapier nadal wypisuje ostrzeżenie o sposobie inicjalizacji.
- **68 ujęć** w Chromium na M1. W biurze sprawdzono czas na monitorze podczas pauzy i po wznowieniu. Zmiana odliczania z 10 na 11 sekund zmieniła 4191 pikseli przy progu różnicy RGB powyżej 54. Po przywróceniu czasu nie było różnic powyżej progu. [Porównywarka](compare.html) zawiera też cztery pary wykonane o obu porach dnia.
- Na moście przy progu różnicy RGB powyżej 42 ślad na szkle zmienił 4607 pikseli w dzień i 4750 w nocy. W obu próbach 9 odprysków wygenerowało po dwa zgłoszenia dźwięku kontaktu z podłogą po wznowieniu oraz zero w pauzie. Ślad zniknął wraz ze zmianą rundy.
- W krótkiej próbie z rejestracją WebGL w wersji roboczej wystąpił odstęp 368,2 ms pomiędzy aktualizacjami z kroku 1248 i 1272. Pierwsze użycie programu z przezroczystością dla odbicia postaci przypadło na ten sam przedział, co wcześniej obserwowane zacięcie. W czterech krótkich próbach problem był nieregularny. Po zmianie [sposobu zanikania](characters.md) programów z przezroczystością dla postaci nie odnotowano, a maksymalny odstęp w kolejnej krótkiej próbie wyniósł 49,2 ms. W połowie przejścia poziom różnicy kolorów względem samego tła wyniósł 57% różnicy pełnej sylwetki. Numer programu pozostał stały. To obserwacje z jednej konfiguracji i nie rozstrzygają przyczyny wcześniejszego zacięcia.
- Dla wydania z protokołem 9 sprawdzono 12 klientów WebSocket, trzy rundy pojedynku, odzyskanie miejsca i wyniku, nocne lobby, rezerwację miejsca, zastąpienie bota w drugiej rundzie i zmianę gospodarza. Próba mapy GLB objęła pojedynek, lobby 2 na 2 oraz odrzucenie pliku o niezgodnej sumie kontrolnej.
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
