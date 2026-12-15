# Browser Strike — wymagania i kryteria odbioru

Zbuduj i przetestuj autorską, drużynową grę FPS 3D do prywatnych meczów w biurze. Punktem odniesienia dla tempa rund i sterowania jest Counter-Strike 1.6. Stosuj własny balans, interfejs i mapy oraz własne lub licencjonowane modele, tekstury i dźwięki. Zachowaj informacje o licencjach.

Priorytetami są szybka reakcja na sterowanie, wiarygodność trafień, płynność i czytelność. Dąż do fotorealizmu w granicach tych wymagań. Rozwijaj projekt etapami. Po każdym etapie zachowaj działającą wersję i wyniki testów.

## 1. Pierwszy pojedynek w LAN

- Klient bez instalacji w desktopowym Chrome, Edge i innych przeglądarkach Chromium. Serwer na Ubuntu Server uruchamiany przez Docker Compose. Gra po wdrożeniu ma działać bez internetu, z lokalnymi zasobami, fontami i dźwiękami. Bez zewnętrznego CDN i telemetrii.
- Prywatny dostęp z dozwolonej sieci LAN. Pseudonim i wspólne hasło konfigurowane na serwerze. Obsłuż błędne hasło, powtarzające się pseudonimy, pełny serwer, rozłączenie i powrót do sesji.
- Prosta sala testowa z przeszkodami, progiem i schodami. Dwie drużyny, po jednej rozpoznawalnej postaci na stronę, jeden model broni, zdrowie, amunicja, obrażenia, śmierć, wynik i automatyczny start kolejnej rundy.
- Serwer rozstrzyga ruch, trafienia, zakupy, cele i wynik. Stały krok symulacji niezależny od renderowania, lokalne przewidywanie ruchu, korekty, interpolacja pozostałych postaci i ograniczona kompensacja opóźnień.

**Odbiór.** Dwie osoby na oddzielnych komputerach otwierają adres LAN, dołączają i rozgrywają trzy kolejne rundy bez odświeżania strony. Obaj klienci pokazują identyczny wynik. Sprawdź również odzyskanie połączenia. Jeśli dostępne są tylko dwa symulowane klienty, oznacz osobno test na fizycznych komputerach jako niewykonany.

## 2. Sterowanie, ruch i strzelanie

- WASD i mysz, Spacja skok, Shift cichy chód, Ctrl kucanie. LPM strzał, PPM funkcja dodatkowa lub luneta, R przeładowanie, E interakcja, G upuszczenie, Q poprzedni przedmiot, 1–5 i kółko myszy wybór wyposażenia. B zakupy, przytrzymany Tab wyniki, M drużyna, Esc menu.
- Zmiana klawiszy i czułości, pełny ekran, Pointer Lock, poprawny powrót po zmianie karty. Przewidywalne przyspieszanie, hamowanie, zmiana kierunku, skok, lądowanie i kolizje. Bez zakleszczania na narożnikach i drgań kamery.
- Najpierw pistolet, karabinek i karabin z lunetą. Każdy ma odmienny charakter, cenę i autorskie parametry. Dynamiczny celownik, wpływ ruchu na celność, serie i powrót celności. Oddziel rozrzut symulacji od animacji i wizualnego odrzutu kamery.
- Luneta z kilkoma poziomami przybliżenia, płynną zmianą pola widzenia i osobną czułością. Dla pozostałych modeli klasyczny celownik bez przymusowego przybliżenia.
- Zróżnicowane strefy trafień i obrażenia. Spójność animacji pierwszoosobowych, sylwetek i kolizji. Natychmiastowa reakcja wizualna na kliknięcie. Potwierdzenie trafienia dopiero po decyzji serwera.
- Widok diagnostyczny dla twórcy pokazujący FPS, ping, kolizje i przyczyny rozbieżności trafień.

**Odbiór.** Porównaj przy 30 i 60 FPS zatrzymanie i pojedynczy strzał, krótką i długą serię oraz płynność lunety. Sprawdź powtarzalność ruchu i wyniku symulacji przy tych samych wejściach. Przygotuj krótką próbę porównawczą dla graczy.

## 3. Pełny mecz i mapa „Drukarnia”

- Jeden mecz do 12 aktywnych uczestników łącznie z botami. Drużyny T i CT. Obsłuż 1 na 1, 2 na 2 i 6 na 6. Lobby, wybór i równoważenie drużyn, rozgrzewka, zakupy, runda na czas, jedno życie, obserwowanie swojej drużyny po śmierci, zmiana stron, rewanż i restart przez gospodarza.
- Ekonomia rundowa. Pieniądze początkowe, nagrody za wyniki rund, eliminacje, asysty i cele, limit salda oraz reset przy zmianie stron. Ceny, czas i strefy zakupów. Podnoszenie, upuszczanie i zachowywanie wyposażenia po przeżyciu rundy.
- Tryb z wirtualną bombą i punktami A/B. Losowy przydział przedmiotu misji, przekazanie, podniesienie, interakcje, odliczanie, sygnały i warunki zwycięstwa. Obsłuż upływ czasu, eliminację drużyny w trakcie odliczania i rozłączenie gracza z przedmiotem.
- HUD z celownikiem, zdrowiem, pancerzem, amunicją, wyposażeniem, pieniędzmi, czasem, wynikiem, radarem drużyny, eliminacjami i celami. Tab pokazuje drużyny, wynik, pseudonimy, zabójstwa, asysty, zgony, ping, status i oznaczenia botów. Sortowanie oraz jednoznaczne zasady przyznawania asyst.
- Autorska „Drukarnia” z halą, przeszkloną antresolą, biurami, magazynem i ekspedycją. Alternatywne przejścia, różnice wysokości, strefy startu i zakupów, dwa cele oraz mniejszy wariant dla 2 na 2. Najpierw sprawdź układ z prostych brył. Porównaj czasy dojścia i wyniki po zamianie stron.

**Odbiór.** Rozegraj pełny mecz z zakupami i zmianą stron. Sprawdź limit 12 miejsc, wyniki obu drużyn, stan pieniędzy przez trzy rundy i każdy sposób zakończenia rundy. Na tym etapie wykonaj także wczesną próbę importu z punktu 6.

## 4. Boty i trening

- Serwerowe boty w obu drużynach. Gra solo, uzupełnianie składów oraz zwalnianie miejsca dla człowieka.
- Nawigacja NavMesh, omijanie przeszkód, wychodzenie z zablokowania, słuch, ograniczone widzenie i pamięć. Kilka poziomów trudności zmieniających reakcje, zachowanie i błędy. Zakupy i realizacja celów obu trybów.

**Odbiór.** Jeden człowiek i 11 botów kończą kolejne rundy. Sprawdź dołączenie drugiej osoby i brak śledzenia niewidocznego przeciwnika przez ściany.

## 5. Drugi tryb, wyposażenie i oprawa

- Ratowanie zakładników sterowanych przez AI. Interakcja, podążanie, nawigacja, strefa ewakuacji i warunki zwycięstwa. Dopuszczalny osobny wariant mapy.
- Dodaj pistolet maszynowy, strzelbę, wyposażenie do walki wręcz, granaty z efektami obrażeń, dymu i oślepienia, pancerz, hełm i przedmioty misji.
- Docelowo pięć postaci do wyboru na drużynę. Równe strefy trafień, rozpoznawalne sylwetki i płynne animacje ruchu oraz interakcji.
- Realistyczna skala i materiały PBR, oświetlenie, cienie, odbicia, ambient occlusion, dłonie, animacje wyposażenia, ślady kontaktu z otoczeniem i cząsteczki. Poziomy szczegółowości modeli i ustawienia jakości od Low do Ultra.
- Dźwięk przestrzenny z kierunkiem, odległością i akustyką pomieszczeń. Kroki zależne od podłoża, skoki, lądowania, wyposażenie, cele i komunikaty rund. Osobne poziomy głośności.

**Odbiór.** Sprawdź ewakuację zakładników z udziałem botów, oba wyniki misji i synchronizację efektów. Ustawienia grafiki nie mogą ujawniać postaci ukrytych w dymie.

## 6. Własne mapy ze skanów

- Od początku oddziel dane mapy od kodu gry. Przygotuj lokalny proces importu modeli z fotogrametrii lub LiDAR, preferencyjnie GLB/glTF. Uwzględnij skalę, oczyszczenie, uproszczenie geometrii, tekstury, oświetlenie, osobne kolizje, NavMesh i znaczniki trybów.
- Wersjonowane paczki map, lokalne pobieranie przez klientów i walidacja punktów startowych, stref zakupów, celów, przeszkód i dostępności tras. Surowe skany pozostają u autora. Przed eksportem usuń prywatne szczegóły z zasobów udostępnianych graczom.
- Zacznij od pokoju z przejściem i schodkiem. Przy braku prywatnego skanu użyj jawnie oznaczonego modelu testowego i udokumentuj późniejszą próbę na skanie.

**Odbiór.** Dodaj nową mapę bez zmiany kodu gry. Zweryfikuj skalę, ruch, kolizje, widoczność, zgodność wersji po obu stronach i trasę bota.

## 7. Wydajność i wydanie

- Minimum 30 FPS na uzgodnionym komputerze biurowym i cel 60 FPS na mocniejszym sprzęcie. Zapisz konfiguracje CPU, GPU, RAM, rozdzielczość i ustawienia. Raportuj czasy klatek p95 i p99, 1% low oraz liczbę i długość spadków. Osobno zmierz obciążenie serwera.
- Sprawdź 12 klientów oraz jednego gracza z 11 botami, wielu widocznych graczy, dym, szybki obrót kamery, pierwsze ładowanie i dłuższą sesję. Odróżniaj symulowane obciążenie od testów na sprzęcie graczy.
- Dostarcz kod, konfigurację Docker Compose, przykład konfiguracji bez haseł produkcyjnych, instrukcję instalacji i uruchomienia w LAN, testy i raport. Wypisz wykonane testy, ich wyniki oraz próby wymagające dodatkowego sprzętu lub danych. Nie deklaruj niezmierzonych wyników.

Poza zakresem pozostają stałe konta, rankingi, progresja, sezony, mikropłatności, sklep ze skórkami, zdolności specjalne i publiczny matchmaking.
