# Browser Strike 0.18.0 · cienie i chwyt w locie

**15 grudnia 2026 r.** · [Porównanie obrazu](compare.html) · [Opis materiałów i oświetlenia](art.md) · [Odbiór 0.17.0](testing-v0.17.md) · [Odbiór 0.16.0](testing-v0.16.md) · [Odbiór 0.15.0](testing-v0.15.md) · [Odbiór 0.14.0](testing-v0.14.md) · [Odbiór 0.13.0](testing-v0.13.md) · [Odbiór 0.12.0](testing-v0.12.md) · [Odbiór 0.11.0](testing-v0.11.md) · [Odbiór 0.10.0](testing-v0.10.md) · [Odbiór 0.9.0](testing-v0.9.md) · [Odbiór 0.8.0](testing-v0.8.md) · [Odbiór 0.7.0](testing-v0.7.md) · [Odbiór 0.6.0](testing-v0.6.md) · [Odbiór 0.5.0](testing-v0.5.md) · [Testy 0.1.0](testing-v0.1.md)

## Koszt grafiki na Macu M1

Chromium na Apple M1, 16 GB pamięci, WebGL 2 przez ANGLE Metal. Obszar strony 1920 × 1080, prezentacja około 60 Hz. Ultra rysuje scenę w rozdzielczości 2560 × 1440 i pomniejsza ją do okna. Wysoka rysuje ją bez powiększania. Osiągnięcie 60 FPS nie wyznacza maksymalnej liczby klatek na ekranie o wyższej częstotliwości.

Test w **Diagnostyce** trwa 90 sekund po pięciu sekundach rozgrzewki. Obejmuje Drukarnię, 11 animowanych postaci, wyposażenie, dym oraz obroty kamery. W obu wydaniach sprawdzono noc na Wysokiej i Ultra, a także dzień na Ultra. Każdy wariant zmierzono raz. W 0.18.0 na Ultra zmieniło się liczenie przesłonięcia światła. Na Wysokiej i Ultra pojawiły się też ruchome oznaczenia. Odczyty dla całej sceny obejmują obie zmiany. Inne źródła zmienności to temperatura komputera, praca przeglądarki poza grą i zmiany w przebiegu rund.

| Scena kontrolna | Średnio | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy | Łączny czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.17.0 Noc · Wysoka 1080p | 60,0 FPS | 53,5 FPS | 18,3 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.17.0 Noc · Ultra 1440p | 33,1 FPS | 19,6 FPS | 35,0 / 48,0 ms | 782 | 152 ms | 32,35 s |
| 0.17.0 Dzień · Ultra 1440p | 34,2 FPS | 20,7 FPS | 34,9 / 35,3 ms | 747 | 135 ms | 30,65 s |
| 0.18.0 Noc · Wysoka 1080p | 60,0 FPS | 53,4 FPS | 18,4 / 18,6 ms | 0 | 0 ms | 0,00 s |
| 0.18.0 Noc · Ultra 1440p | 34,7 FPS | 21,2 FPS | 35,0 / 35,3 ms | 743 | 102 ms | 30,01 s |
| 0.18.0 Dzień · Ultra 1440p | 34,0 FPS | 19,8 FPS | 35,0 / 48,0 ms | 746 | 151 ms | 31,03 s |

| Profil 0.18.0 | Odstępy między klatkami | CPU p95 na rysowanie | GPU p95 z zapytania WebGL | Maks. wywołania | Maks. raportowane trójkąty |
| --- | ---: | ---: | ---: | ---: | ---: |
| Noc · Wysoka 1080p | 5402 | 4,40 ms | 13,62 ms | 252 | 1 423 532 |
| Noc · Ultra 1440p | 3122 | 5,80 ms | 61,57 ms | 352 | 1 934 622 |
| Dzień · Ultra 1440p | 3059 | 5,30 ms | 62,69 ms | 349 | 1 934 622 |

Spadek to ciąg odstępów dłuższych od 33,33 ms z tolerancją 0,25 ms. Wartość 1% low to odwrotność średniego czasu najwolniejszego 1% próbek. Czasy CPU i GPU dotyczą różnych części asynchronicznego renderowania. Danych z zapytań GPU nie należy sumować z czasami CPU ani utożsamiać z czasem między prezentacjami. Liczniki geometrii uwzględniają dodatkowe przebiegi. Od 0.7.0 wartości maksymalne dotyczą tylko mierzonego fragmentu, dzięki czemu nie uwzględniają przygotowania odbicia hali przy starcie.

## Nocny mecz 6 na 6 na Ultra

W osobnej próbie `ARENA_NIGHT=1 ARENA_QUALITY=3 npm run test:office` Chromium połączył się z lokalnym serwerem Node w odizolowanym pokoju. Tryb ewakuacji w pełnej Drukarni obejmował jednego gracza sterowanego skryptem, 11 aktywnych botów, HUD, radar i Web Audio. Drugi klient wszedł do lobby i opuścił je przed rozpoczęciem gry. Gra rysowała 2560 × 1440 pikseli w oknie 1920 × 1080.

- **Średnia 38,8 FPS** i **1% low 24,2 FPS**. Czas klatki p95 wyniósł 34,8 ms, a p99 wyniósł 35,3 ms. Odnotowano 404 spadków poniżej 30 FPS przez łącznie 14,86 s. Najdłuższy spadek trwał 83 ms.
- 90 sekund sterowania po restarcie dało 54,53 s aktywnych rund i 2113 odstępów między klatkami. Pomiar obejmuje widok obserwatora i pomija przerwy, zakupy oraz pauzę.
- Najdłuższy odstęp między dwiema klatkami wyniósł 51,5 ms. Rejestr zawiera m.in. liczbę wywołań rysowania, nowych kompilacji shaderów, niedawnych upadków i rodzaje zdarzeń w grze. Czas procesora dotyczy poprzedniej klatki. Odczyty GPU docierają z opóźnieniem.
- [Zrzut z rozgrywki z interfejsem](screens/match-18.jpg). Pełny mecz ma inny rozkład obciążenia niż scena kontrolna. Obie próby dotyczą jednego Maca.

## Próby w 0.18.0

- **133 testy logiki**, w tym 18 symulowanych meczów. [Wejście na skrzynię w Hali 02](../tests/reach.test.ts) przy 5 m/s udało się dla 171 odległości od 0,35 do 2,05 m co centymetr. Przypadek 2,12 m kończył się zwykłym skokiem. Przy 2,05 m od wybicia do wylądowania na skrzyni upływały 44 kroki symulacji. Po wejściu z wciśniętym W prędkość wyniosła 2,8 m/s. Przewidywanie z pakietów przed chwytem i w jego trakcie odtwarzało serwer do końca wspinania. Odnotowano po jednym zdarzeniu wybicia, chwytu i lądowania.
- **Ruch oznaczeń**. Sprawdzono minimalny pionowy prześwit 2,59 m dla 19 tablic na trzech mapach, również przy skrajnym wychyleniu. [Symulacja](../tests/suspension.test.ts) przy częstotliwościach 24, 36, 60, 72 i 144 FPS dała ten sam końcowy kąt i prędkość. Test przechodzi przez pauzę, porównuje bieg blisko i daleko od tablicy, lądowanie, tłumienie po wyłączeniu nawiewu i ogranicznik.
- **86 kadrów GPU** oraz [galeria](compare.html#signs18). Dwie nowe pozy pierwszoosobowe przy [chwycie](screens/catch-18.jpg) i [tym samym ruchu nocą](screens/night-catch-18.jpg). W czterech kadrach Drukarni wymuszenie kątów −0,021 i +0,021 rad przy zatrzymanym czasie zmieniło od 14 369 do 38 040 pikseli powyżej progu różnicy RGB 30. Wspólna siatka ma dziewięć niezależnych osi obrotu. Ujęcia porównawcze 0.17.0 zarejestrowano z lokalnej kopii tego wydania przed aktualizacją kontenera.
- **[Stabilność obrazu](../tests/lightMotion.ts)**. W biurze zatrzymano czas, obrócono kamerę o odpowiednik 0,5 do 2 pikseli przy środku kadru i przeliczono współrzędne obrazu do poprzedniego widoku. Pomiar przy 1821 × 1024, pomocniczy bufor 910 × 512. W czterech wycinkach przy książkach, lampie i kubku średnia bezwzględna różnica zielonego kanału na łagodnych powierzchniach spadła z 1,522 do 1,423 poziomu z 255 w dzień i z 1,610 do 1,496 w nocy. Na ostrych krawędziach zmieniła się z 7,15 na 6,98 i z 9,94 na 9,83. Dla gładkich obszarów p95 spadł z 5 do 4, p99 pozostał na 8. Po powrocie do początkowego kąta różnica wyniosła zero. Próg podziału wynosi 14 poziomów. Porównanie dotyczy tych fragmentów i tej kamery. Obejmuje także wpływ zmiany perspektywy, filtra wygładzającego i próbkowania materiału.
- **[Tor z botem](../tests/course.ts)** w Chromium 1440 × 900. Skrypt po podpowiedzi przytrzymał W i Spację, zobaczył potwierdzenie chwytu w powietrzu po 0,78 s w dzień i po 0,82 s w nocy. Następnie przeszedł do ślizgu. Po pauzie i restarcie pokonał komplet ośmiu punktów w 12,07 i 12,13 s, zapisał rekord i uruchomił zwykły pojedynek. To czasy sterowania skryptem.
- **WebSocket i przeglądarka**. 12 klientów, trzy rundy ze zgodnym wynikiem 3 do 0, powrót z tokenem, migracja gospodarza i przejęcie bota. Chromium i trzy dodatkowe połączenia w ewakuacji 2 na 2 ponownie przekazały opiekę i zaliczyły uratowanie jednej osoby. W Dockerze sprawdzono też aktywnego bota, wspinanie, ślizg, pauzę, 6 na 6, obie strony ewakuacji solo i dwóch graczy LAN. Caddy obsłużył sesję HTTPS i grę po WSS.
- **Wykryta i naprawiona usterka GLB**. W pierwszej próbie dwóch profili wszystkie rundy zakończyły się poprawnie, ale konsola zgłosiła błąd w wariancie shadera dla importowanych poziomów. Poza ścieżką map wbudowanych brakowało deklaracji środka próbki. [Test mapy](../tests/map.ts) sprawdza teraz również błędy konsoli i wymaga potwierdzenia odrzucenia modelu po celowej zmianie sumy kontrolnej. Po poprawce test przeszedł, a dwa profile rozegrały w pokoju GLB trzy rundy ze zgodnym wynikiem 2 do 1 i weszły do czwartej bez odświeżenia. Sprawdzono ponownie Caddy. Testy map wbudowanych wykonano przed wydzieleniem tej deklaracji. Dla nich po przetworzeniu dyrektyw kod shadera jest taki sam. Lokalny kontener korzysta z [kopii tylko do odczytu](../README.md) z powodu pełnego dysku maszyny wirtualnej Dockera.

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
