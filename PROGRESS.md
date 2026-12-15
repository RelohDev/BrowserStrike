# Browser Strike · karta odbioru 0.20.0

Aktualizacja z 15 grudnia 2026 r. Wersja do zamkniętych prób firmowych. [Wymagania](BROWSER_STRIKE.md) · [Uruchomienie na Macu](README.md) · [Konfiguracja LAN](docs/lan.md) · [Raport testów](docs/testing.md) · [Pierwsza sesja](docs/playtest.md)

## Zmiany w 0.20.0

- [x] [Terminal Północny](README.md#terminal-północny) o wymiarach 312 × 255 m. Dwa zadaszone place przeładunkowe, dwa doki celne, wiadukt, antresole i cztery wieże. Dzień i noc.
- [x] Obie misje, 6 na 6 i 12 na 12. Do 23 botów w grze solo, lobby na 24 miejsca, wyniki obu drużyn obok siebie.
- [x] 16 ciągów schodów, 16 dwukierunkowych drabin i 32 rozbijane szyby. Protokół 14 przekazuje aktualny stan także po wznowieniu połączenia.
- [x] [Testy](docs/testing.md) drabin, wszystkich 48 tras start–cel, zgodności szyb u 24 klientów i gry w Chromium. Do sprawdzenia na 24 fizycznych stanowiskach.

## Zmiany w 0.19.0

- [x] [Okna i plakaty](docs/compare.html#panes19). Widok za oknami zmienia się przy przejściu wzdłuż ściany. Nocą widać krople i oświetlone piętra warsztatów. Nawiew i ruch oglądanej postaci poruszają arkuszami. Wysoka i Ultra korzystają z lokalnych materiałów. [Szczegóły](docs/art.md#okna-i-plakaty-w-0190).
- [x] 138 testów logiki, 22 wybrane kadry GPU, sprawdzenie menu i gry w Chromium, GLB, 12 klientów WebSocket, powrót do pokoju, HTTPS i WSS przez Caddy. [Wyniki 0.19](docs/testing-v0.19.md) oraz [pełny pomiar 0.18](docs/testing-v0.18.md).
- [x] [Gra z botami](http://127.0.0.1:4783/) działa na tym Macu w Dockerze. Wykorzystano [kopię tylko do odczytu](README.md#lokalna-kopia-przy-małej-ilości-miejsca-w-dockerze).

## Zmiany w 0.18.0

- [x] [Chwyt w locie](README.md#chwyt-w-locie-i-oznaczenia-drukarni). Wybij się wcześniej z biegu i przytrzymaj W i Spację. Przy wejściu na skrzynię postać ugina kolana i może zachować część prędkości. Klient i serwer korzystają z protokołu 13.
- [x] [Oznaczenia i cienie](docs/compare.html#signs18). Siedem piktogramów, podświetlenie i zawiesia reagujące na ruch. Na Ultra dokładniejsze cienie bliskich obiektów i filtr uwzględniający kształt powierzchni. [Opis i ograniczenia](docs/art.md).
- [x] 133 testy logiki i 86 ujęć na GPU. Dwa biegi w Chromium, próby WebSocket, GLB i Docker oraz pomiar stabilności obrazu przy obrocie kamery. [Raport](docs/testing-v0.18.md).

## Zmiany w 0.17.0

- [x] [Załoga Drukarni](docs/compare.html#staff17). Profilowane głowy 3D, ruchome powieki, ubrania robocze, rękawice i identyfikatory reagujące na przyspieszenie. [Pochodzenie tekstur](docs/art.md).
- [x] [Kierowanie eskortą](README.md#poprowadź-ewakuację-z-botami). Wybór strony przed pierwszą rundą z botami, polecenie **F**, przekazanie opieki przez **E** i odgłosy kroków. Ruch ciała i obroty pochodzą z pakietów serwera. Poprawione podparcie na krawędziach schodów.
- [x] 125 testów logiki, 80 ujęć na GPU, dwie strony w grze solo, [przekazanie eskorty w pokoju 2 na 2](docs/screens/handoff-17.jpg), próby sieciowe i gra w Dockerze. Protokół 12 wymaga odświeżenia kart. [Wyniki](docs/testing-v0.17.md).

## Zmiany w 0.16.0

- [x] [Światło i materiały na suwaku](docs/compare.html#detail16). Poprawiono sposób kodowania nierówności betonu. Wysoka i Ultra zachowują fakturę ściany w słońcu. Na Ultra małe przedmioty dają dodatkowe cienie kontaktowe.
- [x] [Ślizg po schodach](docs/characters.md) uwzględnia nachylenie, tarcie i kierunek ruchu. Powierzchnia stopni jest ryflowana. Światło na brzegach pada na okoliczne obiekty. Protokół 11. W biegu z botem sygnał wspinania uwzględnia zapas dwóch kroków.
- [x] 117 testów logiki, 76 kadrów GPU, odtworzenie ruchu z pakietu, testy przeglądarki, WebSocket i Caddy. [Wyniki](docs/testing-v0.16.md). W wyniku braku miejsca w Dockerze na Macu działa [lokalna kopia](README.md#lokalna-kopia-przy-małej-ilości-miejsca-w-dockerze) oparta na Node 26 i zweryfikowanych zależnościach.

## Zmiany w 0.15.0

- [x] [Porównanie ścian i wentylacji](docs/compare.html#hall) w Hali 02. Na Wysokiej i Ultra widać bieloną cegłę i wirniki, a przy podejściu słychać nawiew. Na Ultra przepływ powietrza porusza paskami zawieszonymi na obudowie.
- [x] [Podejścia i stawianie stóp](docs/characters.md) na 12 biegach schodów. Przejście przy prasie w Drukarni Średniej jest otwarte. Skrzynia w Hali 02 mieści się obok schodów. Zmiana predykcji i kolizji wymaga protokołu 10. Klient wygładza widok przy nieregularnych odstępach między klatkami.
- [x] 111 testów, 73 ujęcia i galeria, dwa biegi z botem, 12 klientów WebSocket, GLB i gra w Dockerze. [Wyniki testów](docs/testing-v0.15.md).

## Zmiany w 0.14.0

- [x] [Tor przeszkód](README.md#tor-przeszkód-w-hali-02) z botem i pomiarem czasu. Na ośmiu punktach Hali 02 można ćwiczyć podciąganie, zwroty, ślizg i skok. Rekord przeglądarki działa przy obu porach dnia.
- [x] [Kamizelka biegacza i ruch dłoni](docs/characters.md). Oznaczenia na podłodze i nad przeszkodą reagują na postęp. Pauza, klawisze i widok wyników zostały dostosowane do treningu.
- [x] 102 testy, 70 kadrów w Chromium, WebSocket, GLB i testy w Dockerze. Dwa kompletne biegi po trasie w przeglądarce opisuje [raport](docs/testing-v0.14.md).

## Zmiany w 0.13.0

- [x] [Biuro i szkło](docs/compare.html). Zegar rundy działa na ekranie nad halą. Na wyższych profilach stanowisko obejmuje także szczegółowe wyposażenie, oświetlenie zadaniowe i materiały. Na moście i w biurze widać ślady uderzeń w szyby. Odpryski wirują i wydają dźwięk przy kontakcie z podłogą.
- [x] [Lądowanie ze ślizgiem](docs/characters.md) po krótkim naciśnięciu V podczas opadania. Licznik jest częścią protokołu 9. Zmieniono też sposób wygaszania sylwetki po upadku.
- [x] 97 testów, 68 kadrów w Chromium, pomiary na GPU, rozgrywka z botami, WebSocket, GLB i testy w Dockerze. [Raport](docs/testing-v0.13.md) opisuje próby odtworzenia długiej klatki w meczu i zmianę programu graficznego.

## Zmiany w 0.12.0

- [x] [Porównanie tego samego kadru](docs/compare.html#light) z cieniem i odbiciem postaci oraz bez tych efektów. Na Wysokiej i Ultra światło podąża za ułożeniem nóg. Na Ultra postacie można zobaczyć także w kałuży.
- [x] [Ruch arkuszy](docs/screens/proofs.jpg) zależy od prędkości, siły lądowania i kontaktu z wodą. Kartki poruszają się w krokach 1/120 s i zatrzymują się przed przeszkodą.
- [x] 93 testy, 63 ujęcia, Caddy, 12 klientów WebSocket, GLB i gra z botami w Dockerze. [Pomiary](docs/testing-v0.12.md) można powtórzyć jednym poleceniem `npm run test:measure`.

## Zmiany w 0.11.0

- [x] [Widok gracza](docs/characters.md) obejmuje nogi, buty, ruchome ochraniacze i pas. Nogi dopasowują się do stopni i przeszkód. Pełna sylwetka rzuca cień od profilu Średnia. Poprawiono przechył kamery po skręcie.
- [x] [Rytm biegu](src/shared/pace.ts) wynika z pokonanej odległości po ziemi. Ruch rąk i nóg, dźwięk oraz kontakt z wodą korzystają z jednego licznika w protokole 8. Po wyjściu z wody na betonie widać [odciski mokrych butów](docs/screens/treads.jpg).
- [x] 86 testów, 58 kadrów w Chromium, pomiary na GPU, rozgrywka z botami, WebSocket i powrót do lobby. [Raport](docs/testing-v0.11.md) zawiera też opis pomiaru przechyłu i diagnostyki przycięć.

## Zmiany w 0.10.0

- [x] [Dzień i noc](docs/compare.html) na wszystkich pięciu mapach. Gospodarz wybiera oświetlenie pokoju. Po powrocie do pokoju gracz automatycznie widzi tę samą zmianę co pozostali.
- [x] [Oświetlenie nocne](docs/art.md) uwzględnia światło ciepłych i chłodnych opraw, przesłony oraz odbicia od otoczenia. [Deszcz za szybami łącznika](docs/screens/night-bridge.jpg) słychać na obu piętrach Drukarni. Siła dźwięku zależy od położenia.
- [x] 79 testów i 50 kontroli obrazu w Chromium, w tym porównanie czterech sylwetek z tłem sceny. Próba w Docker Compose z przejściem z dnia do nocy i z powrotem. [Pomiary na M1 i zrzut z rozgrywki](docs/testing-v0.10.md).

## Zmiany w 0.9.0

- [x] [Ślizg po rozbiegu](docs/characters.md) pod V. Ruch z zachowaniem pędu, ograniczony skręt, hamowanie zależne od nawierzchni, podparcie nogą i anulowanie przez S. Wspólna predykcja i serwer w protokole 7.
- [x] [Mokra posadzka](docs/screens/pool.jpg) na pięciu mapach. Fale, rozpryski, odbicia wody na Ultra i dźwięki kontaktu. Przygotowanie efektów wizualnych przed pierwszym dymem.
- [x] 76 testów, 39 kontroli obrazu, sprawdzenie W i V w Chromium oraz porównanie pikseli warstwy wody. [Wyniki pomiarów](docs/testing-v0.9.md). Sprawdzono wersję lokalną 0.9.0 w Docker Compose.

## Zmiany w 0.8.0

- [x] [Światło odbite na pięciu mapach](docs/art.md#jak-odtworzyć-światło-odbite), różne wykończenia powierzchni i etykiety drukarskie. [Porównanie](docs/compare.html) pozwala przełączyć lewy kadr na 0.7.0 przy identycznym profilu grafiki. Drobiny w smugach światła na Ultra.
- [x] [Ruch papieru na linii offsetowej](docs/screens/press.jpg) z własną grafiką, kierunkowy dźwięk podawania i praca silnika. [Upuszczanie przedmiotów](docs/characters.md) z opadaniem, obrotem i dwoma tłumionymi odbiciami. Dźwięk pierwszego kontaktu uwzględnia powierzchnię.
- [x] 67 testów i 34 kontrole obrazu. Usunięto dwa zbędne warianty shaderów. Dodatkowe pola raportu diagnostycznego rozdzielają czas animacji i rysowania sceny. Uruchomiono wersję 0.8.0 w lokalnym Docker Compose.
- [x] [Pomiary na M1](docs/testing-v0.8.md) w scenie kontrolnej dały 60,0 FPS na Wysokiej i 38,2 FPS na Ultra. W meczu 6 na 6 na Ultra uzyskano 41,3 FPS i 24,3 FPS dla najwolniejszego 1% klatek.

## Zmiany w 0.7.0

- [x] [Strój postaci](docs/characters.md) ma materiały z własnymi mapami faktury i połysku, widoczne szwy i fałdy oraz odbicia hali na goglach. Zegarek na rękawie wskazuje czas i zdrowie. [Galeria porównawcza](docs/compare.html) obejmuje też postać z bliska.
- [x] Stopy podpierają postać podczas kroku. Ręce cofają się przy przeszkodach. Reakcja na trafienie uwzględnia kierunek i strefę kontaktu. Po eliminacji działa lokalna symulacja bezwładności i kontaktu ze schodami, podłogą oraz ścianą, z dźwiękiem zależnym od siły uderzenia.
- [x] Wejście na niższy ładunek klawiszami ruchu do przodu i skoku. Sprawdzono wolne miejsce, przerwanie, kontakt rąk i odtworzenie ruchu przez klienta. Protokół 6. Nowe ładunki w obu większych Drukarniach i poprawione ustawienie kolidujących skrzyń. Bot po upuszczony moduł potrafi wejść nawet na dwa poziomy i wrócić na podłogę.
- [x] 60 testów logiki włącznie z 18 meczami, oddzielnie [36 prób misji](docs/layout.md) i kontrola 29 kadrów w Chromium. Do pliku diagnostycznego dodano szczegóły 128 ostatnich klatek dłuższych niż 67 ms.
- [x] [Pomiar na M1](docs/testing-v0.7.md) w oknie 1920 × 1080. Wysoka 60,0 FPS i Ultra 38,7 FPS w scenie kontrolnej. Pełny mecz 6 na 6 na Ultra osiągnął średnio 41,5 FPS przy 23,3 FPS dla 1% low.

## Zmiany w 0.6.0

- [x] [Porównanie obrazu z wersją 0.5.0](docs/compare.html). Oświetlenie kierunkowe z projekcją okien, cieniami kontaktowymi i rozpraszaniem w powietrzu. Odbicie stałej scenografii w posadzce na Ultra. Cztery nowe [lokalne tekstury](docs/art.md), w tym panorama za łącznikiem.
- [x] Wspólna fizyka gracza i predykcji, tolerancja skoku, bezwładność w powietrzu, lądowanie zależne od prędkości, dopasowanie stóp do stopni. Ugięcie kamery i animacja rąk z tłumieniem. Osobne lokalne kolizje drobin oraz kartek.
- [x] 46 testów z pełnym zestawem map, 22 kadry i próby sieciowe. Protokół 5 wymaga odświeżenia kart. W [scenie kontrolnej](docs/testing-v0.6.md) Wysoka 1080p osiągnęła 60,0 FPS, a Ultra 1440p 40,2 FPS. W meczu z 11 botami Ultra osiągnęło 42,6 FPS średnio i 21,5 FPS dla 1% low. Profil Ultra ma pierwszeństwo na czystych ustawieniach.
- [ ] Dalsze zbliżenie do realizmu dużych gier konsolowych wymaga pracy nad szczegółami twarzy i dłoni, deformacją tkanin oraz przejściami animacji. W 0.19.0 za górnymi oknami widać kilka planów z efektem paralaksy. Gra nie ma pełnej symulacji oświetlenia pośredniego.

## Stan wymagań

| Obszar | Co działa w 0.13.0 | Jak sprawdzono |
| --- | --- | --- |
| 1. Prywatny LAN | Serwer 60 Hz, stan 30 Hz, predykcja, interpolacja, historia do 100 ms, sesje, TLS i WSS, wspólne hasło, skład i powrót | 12 oddzielnych klientów, odrzucenie 13., rozróżnianie pseudonimów. Dwie instancje klienta w Chromium rozegrały trzy rundy. Powrót sprawdzony też przez WebSocket. |
| 2. Sterowanie | Skróty, czułość, pełny ekran, blokada myszy i tryb zastępczy, kucanie, hamowanie, skok, wspinanie, ślizg, kroki, luneta, potwierdzanie trafień i diagnostyka | Porównanie 30 i 60 FPS dla identycznych wejść, obu przybliżeń i serii. Próby Rapier przy narożnikach, schodach i przeszkodach. Dostępny [scenariusz dla gracza](README.md#szybka-próba-porównawcza). |
| 3. Mecz | Pojedynki i zespoły 2, 3 lub 6 osób, lobby, gospodarz, rozgrzewka, zakupy, wyposażenie, radar, tabela, obserwacja, A/B, zmiana stron i rewanż | Ekonomia sześciu rund, nagrody i asysty, warunki zakończenia, przekazanie modułu, rezerwacja i migracja gospodarza. [Porównanie dojść i wyników po zmianie stron](docs/layout.md). |
| 4. Boty | Trzy trudności, trzy zachowania treningowe, wzrok, słuch, pamięć, NavMesh i ruch po piętrach. Dołączanie ludzi w miejsce botów | 100 rund Hali 01, 20 Hali 02, 200 tras parteru, 16 podejść od schodów i z powrotem. Drugi klient dołączył w trakcie meczu i objął miejsce w kolejnej rundzie. |
| 5. Cele i oprawa | Eskorta dwóch osób, 13 modeli wyposażenia, pancerz, hełm i moduł. Pięć strojów na stronę, dłonie i animacja. PBR, odbicia, cienie, efekty, cztery jakości, dźwięk przestrzenny i własna muzyka | 18 pełnych meczów symulowanych w obu trybach. Kontrola 68 kadrów w Chromium, w tym dym we wszystkich profilach grafiki. Dekodowanie, pętla i przejścia muzyki. |
| 6. Własne mapy | Lokalna paczka GLB z kolizjami, znacznikami, nawigacją i wersjonowaniem. Wybór mapy w menu bez zmian kodu | [Syntetyczny pokój](docs/maps.md) 10 × 14 m. Przejście, stopień 16 cm, widoczność, ruch i trasa bota, pojedynek, lobby 2 na 2 oraz odrzucenie uszkodzonej wersji. |
| 7. Wydanie | Compose dla Maca i oddzielny wariant LAN, konfiguracja bez hasła produkcyjnego, instrukcje, kod i licencje, eksport diagnostyki | Kompilacja, 97 testów z pełnym zestawem map i pomiary GPU. Pomiary serwera i próba 12 minut dotyczą 0.5.0. Wersję 0.13.0 sprawdzono na lokalnym serwerze Node i w kontenerze. Sesja przez Caddy przeszła w izolowanej sieci Docker. |

## Etapy i decyzje

- [x] **Punkt odniesienia**. Git `v0.1.0`, `748327e` i [raport początkowy](docs/testing-v0.1.md). Oddzielny pomiar starszej sceny na M1 w 1080p dał 60 FPS, 1% low 56,5 oraz p95/p99 17,5/17,7 ms. Rozmiar i obciążenie sceny zmieniły się w kolejnych etapach.
- [x] **Ruch i zasady**. Usunięto kroki podczas napierania na ścianę. Przedmioty zachowują wysokość podłogi na piętrze. Eskorta korzysta z kontrolera ruchu z kolizjami i nawigacją. W pierwotnych 90 rundach samych botów nie było pełnej ewakuacji. W końcowych 44 rundach ewakuacji z jednym bezczynnym klientem boty odprowadziły obie osoby 26 razy. Skład prób był różny.
- [x] **Drużyny i mapy**. Najpierw sprawdzono układy i przejścia Drukarni. Pełny obrys ma 78 × 68 m. Dwie hale łączą się przez dwa przejścia na parterze i przeszklony most na wysokości 3,06 m, z czterema dojściami po schodach. Zachowano krótką trasę treningową w Hali 01. Domyślny pojedynek trafia do większej Hali 02. Naprawiono powrót po utracie łączności.
- [x] **Pierwsza integracja**. Git `v0.5.0-alpha.1`, `706f598`. Lobby, ekonomia, nowe wyposażenie, [postacie](docs/characters.md) i [Night Shift](docs/music.md). Wyniki wstępnych prób przeglądarki, WebSocket i importu potwierdzono ponownie po integracji.
- [x] **Oprawa i czytelność**. Materiały powierzchni i oświetlenie hal, biuro, ekspedycja, modele sprzętu na podłodze, widoczność w dymie, cienie i dwa poziomy szczegółowości postaci. Usunięto odwrócone oznaczenia, dodano tablice mostu oraz równoczesny podgląd radaru i statystyk. [Zrzuty z silnika](docs/art.md#drukarnia-w-silniku-gry). Koszt zakupu zasobów 0 zł.
- [x] **Wydanie lokalne**. Obraz zbudowany, kontener przeszedł kontrolę zdrowia. Zweryfikowano start klienta z Compose, sesję 6 na 6, testy sieciowe, początkowe ładowanie i [ciągłą próbę serwera](docs/soak.md). Instalacja firmowa pozostaje osobną konfiguracją.

## Próby niewykonane na sprzęcie docelowym

- [ ] Dwie fizyczne stacje w LAN, a następnie pełny skład ludzi na 12 komputerach i faktyczne opóźnienia sieci firmowej.
- [ ] Docelowy słabszy komputer biurowy i próg 30 FPS, 30 minut gry w przeglądarce, Chrome i Edge w oknie, prawdziwa blokada kursora i klawiatury, pełny ekran oraz odzyskiwanie fokusu.
- [ ] Odsłuch w słuchawkach, ocena wygody sterowania, balansu i czytelności trafień przez graczy.
- [ ] Instalacja certyfikatu, sprawdzenie ograniczenia do firmowej podsieci, próba przy odłączonym internecie i późniejsza migracja na fizyczny Ubuntu Server.
- [ ] Oczyszczony skan użytkownika oraz zgodność jego geometrii z kolizjami. Zgodnie ze specyfikacją do prób użyto modelu syntetycznego.

Te próby wymagają stanowisk, infrastruktury lub danych właściciela. Wyniki lokalne dotyczą opisanego Maca. [Karta prób i błędów](docs/playtest.md) pozwala dopisać wyniki po pierwszej sesji.
