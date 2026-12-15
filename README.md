# Browser Strike · 0.20.0

Autorska gra FPS 3D do prywatnych meczów. Pojedynek z botem uruchomisz na jednym komputerze. Na Terminalu Północnym zagrają maksymalnie 24 osoby. Gdy uruchomisz mecz w pojedynkę, pozostałe miejsca zajmą boty. Gracz potrzebuje desktopowego Chrome lub Edge z WebGL 2, klawiatury i myszy. Grafika, muzyka, dźwięki i fonty są lokalne. Projekt nie używa telemetrii ani usług zewnętrznych w czasie gry.

[**Pobierz wydanie 0.20.0**](https://github.com/RelohDev/BrowserStrike/releases/tag/v0.20.0) · [**Instalacja na Ubuntu Server**](INSTALL.md) · [Sterowanie](#sterowanie) · [Raport testów](docs/testing.md)

![Terminal Północny widziany znad strefy A](public/terminal.jpg)

**Nowa mapa**　W menu kliknij kafelek mapy, wybierz **Punkty A/B** lub **Ewakuację** i ustaw **Terminal Północny**. Domyślnie zagrasz 12 na 12. Możesz też wybrać 6 na 6. Zatwierdź przyciskiem **Wybierz** i kliknij **Graj z botami** albo **Graj w LAN**.

## Szybki start na jednym komputerze

Wymagany jest Docker z wtyczką Compose. Pobierz [kod wydania ZIP](https://github.com/RelohDev/BrowserStrike/archive/refs/tags/v0.20.0.zip) i rozpakuj go albo sklonuj repozytorium poleceniami poniżej. Jeśli masz już katalog z kodem, wykonaj w nim tylko ostatnie polecenie.

```bash
git clone --branch v0.20.0 --depth 1 https://github.com/RelohDev/BrowserStrike.git
cd BrowserStrike
docker compose -f compose.local.yaml up -d --build --wait
```

Otwórz [http://127.0.0.1:4783](http://127.0.0.1:4783/) i kliknij **Graj z botem**. Zatrzymasz grę przez `docker compose -f compose.local.yaml stop`. Szczegóły znajdziesz w [instrukcji lokalnej](#na-jednym-komputerze-przez-docker-compose).

## Serwer dla graczy w LAN

[Paczka serwerowa](https://github.com/RelohDev/BrowserStrike/releases/download/v0.20.0/BrowserStrike-v0.20.0-server.tar.gz) zawiera pliki do budowy obrazu oraz [instrukcję instalacji](INSTALL.md). Wariant `compose.yaml` wymaga prywatnego adresu IP, lokalnego DNS, hasła i certyfikatu Caddy. Serwer obsługuje grę przez HTTPS i WSS. Repozytorium nie udostępnia publicznego serwera rozgrywki.

Interaktywną galerię porównawczą otwórz z pliku `docs/compare.html` w pobranym repozytorium.

[Pierwsza sesja firmowa](docs/playtest.md) · [Prywatny LAN](docs/lan.md) · [Pomiary](docs/testing.md) · [Porównaj wersje](docs/compare.html) · [Zrzuty z gry](docs/art.md#drukarnia-w-silniku-gry)

## Terminal Północny

Plac ma 312 × 255 m. To 79 560 m², dokładnie 15 razy tyle, ile zajmuje obrys pełnej Drukarni. Pod wiaduktem znajdują się strefy A i B, na zachodzie zadaszony przeładunek, a na wschodzie doki celne. Nad placem biegną pomosty na wysokości 4,32 m. Cztery wieże mają tarasy na wysokości 8,64 m.

- Na wyższe poziomy prowadzi 16 ciągów schodów i 16 drabin. Żółte kreski na radarze wskazują drabiny. Podejdź do podstawy albo do górnej krawędzi i naciśnij **E**. Postać samodzielnie pokona drabinę. **W** i **S** zmieniają kierunek, **Spacja** pozwala odskoczyć.
- Każda z 32 szyb pęka po trafieniu. Można wtedy przejść przez powstały otwór. Szyby wracają w następnej rundzie. W Drukarni pozostało szkło laminowane.
- Runda na Terminalu trwa do 150 s w Punktach A/B i do 180 s w Ewakuacji. W [lobby](docs/screens/terminal-lobby-20.jpg) widać oba składy. Przytrzymaj **Tab**, żeby zobaczyć [wyniki obu drużyn](docs/screens/terminal-table-20.jpg).

[Start z botami](docs/screens/terminal-game-20.jpg) · [Widok z wieży](docs/screens/terminal-port-20.jpg) · [Nocna zmiana](public/terminal-night.jpg) · [Testy i czasy dojścia](docs/testing.md)

## Okna i plakaty w halach

Na profilach **Wysoka** i **Ultra** włącz **Halę 02**. Po starcie spójrz w lewo i w górę, a potem przejdź wzdłuż ściany. Za szybami widać drzewa, kominy i sąsiednie budynki. Na nocnej zmianie część okien jest oświetlona, po szkle spływają krople. Plakaty poruszają się przy wentylatorach i odchylają się mocniej, gdy przebiegasz obok.

[Porównaj wersje 0.18 i 0.19](docs/compare.html#panes19) · [Zobacz plakat w grze](docs/screens/night-yard-paper-19.jpg)

## Chwyt w locie i oznaczenia Drukarni

Włącz [Tor przeszkód](#tor-przeszkód-w-hali-02) i biegnij po linii startowej. Gdy pojawi się **Przytrzymaj**, trzymaj **W + Spację** do chwytu. Wybijesz się przed skrzynią, oprzesz dłonie o jej brzeg i podciągniesz kolana. Trzymaj dalej **W**, żeby zachować część prędkości. Możesz puścić **W** po chwycie, żeby zatrzymać się na górze. **S** przerywa ruch. [Widok dłoni w dzień](docs/screens/catch-18.jpg) · [Nocą](docs/screens/night-catch-18.jpg)

Na mapie **Drukarnia** włącz **Nocną zmianę** i wejdź na piętro. Spójrz na tablicę **MOST**. Podświetlone znaki na profilach **Wysoka** i **Ultra** reagują na nawiew i ruch w pobliżu. Na Ultra przyjrzyj się też cieniom na blacie w biurze, pod ramami i przy stopniach. [Porównaj cztery ujęcia przed i po zmianach](docs/compare.html#signs18).

## Poprowadź ewakuację z botami

1. Kliknij kafelek mapy i wybierz **Ewakuacja**. W polu [Start z botami](docs/screens/rescue-menu-17.jpg) wybierz **CT • Prowadź eskortę**. Na pierwszą próbę polecam Drukarnię Małą w formacie 2 na 2. Zatwierdź przyciskiem **Wybierz** i kliknij **Graj z botami**.
2. Podejdź do pracownika w odblaskowej kamizelce i przytrzymaj **E** przez pół sekundy. Zabierz obie osoby do wyjścia oznaczonego na radarze literą **E**. Numer nad każdą osobą pozwala rozpoznać ją podczas ruchu.
3. Naciśnij **F**, żeby grupa zaczekała. Wciśnij ponownie, żeby ruszyła za Tobą. W LAN inny gracz CT może podejść do czekającego pracownika i przejąć eskortę, przytrzymując **E**. Bot sam nie przejmuje osoby, która czeka na Twój sygnał. Po utracie przewodnika może do niej podejść każdy z CT.

[Porównaj wygląd załogi w wersjach 0.16 i 0.17](docs/compare.html#staff17) · [Zobacz zatrzymanie eskorty w meczu](docs/screens/handoff-17.jpg)

## Światło i ślizg na schodach

Włącz **Ultra** i spójrz na beton przed prasą albo na ściany w słońcu. Na [czterech ujęciach](docs/compare.html#detail16) możesz przesunąć suwak między wersjami 0.15.0 a 0.16.0. Na profilu Wysoka również widać poprawione materiały i oświetlenie schodów.

Na nocnej zmianie w **Drukarni** wejdź do biura i zawróć w stronę [schodów](docs/screens/night-stairs-16.jpg). Rozpędź się przytrzymując **W**. Przy zejściu naciśnij **V**. Pęd na pochyłości pozwoli przejechać dalej. W przeciwnym kierunku ślizg szybciej wytraca prędkość. Klawisz **S** go przerywa.

## Zmiany w hali

Wybierz **Wysoką** albo **Ultra** i wejdź do **Hali 02**. Spójrz na ścianę przy prasie. Między słupami widać odsłonięte cegły, a na osłonie nawiewu na Ultra poruszają się dwa paski. Obróć się lub odejdź za maszynę, żeby usłyszeć zmianę kierunku i głośności. [Porównaj z wersją 0.14](docs/compare.html#hall).

Wbiegnij na podest, zatrzymaj się na schodach i spójrz pod nogi. Kamera wznosi się równiej, a buty trafiają na stopnie. W **Drukarni Średniej** masz teraz dostęp do obu wejść do biura od strony hali.

## Tor przeszkód w Hali 02

Kliknij kafelek mapy w prawym dolnym rogu. Wybierz **Tryb → Tor przeszkód • solo → Wybierz**, potem **Biegnij z botem**. Strzałki przy poziomie trudności zmieniają tempo bota. Możesz biec w dzień albo nocą.

1. Przytrzymaj **W**. Przy pierwszej skrzyni wciśnij **Spację**, żeby wejść na górę. Biegnij dalej. Po zejściu z ładunku wciśnij **V** w biegu, aby wślizgnąć się w oznaczone koło. Jeżeli miniesz strefę, oddal się i weź rozbieg.
2. Kieruj się strzałką i numerami punktów. Po drugiej wspinaczce zawróć i skocz nad wodą. Masz **90 sekund** na osiem punktów. Bot poczeka na mecie.
3. **Tab** pokazuje międzyczasy, **R** ponawia bieg, **Esc** zatrzymuje zegar. Podpowiedzi uwzględniają zmianę przypisania klawiszy. Rekord i międzyczasy najlepszego biegu zostają w tej przeglądarce. Żeby zagrać w LAN, przełącz tryb na pojedynek, ewakuację lub punkty A/B.

[Start nocą](docs/screens/course-start-night.jpg) · [Kierunek po ślizgu](docs/screens/course-turn.jpg) · [Wynik biegu](docs/screens/course-finish.jpg)

## Biuro i przeszklenia

Uruchom **Drukarnię** z botami. Wejdź po schodach do biura nad halą offsetową i porównaj odliczanie na monitorze z zegarkiem postaci. Przejdź do szklanego łącznika. Po uderzeniu szyba pęka, a drobiny słychać na podłodze. Zobacz też [biuro i szyby za dnia oraz nocą](docs/compare.html#details). W Hali 02 wypróbuj [wślizg z lądowania](docs/characters.md).

## Jak włączyć Nocną zmianę

Kliknij kafelek mapy w prawym dolnym rogu menu. W polu **Oświetlenie** ustaw **Nocna zmiana** i kliknij **Wybierz**. Wróć do gry z botem lub rozpocznij nowy mecz w LAN. Pierwszy gracz wybiera porę dla całego pokoju. Drugi gracz dołącza do trwającej sesji z taką samą porą, niezależnie od ustawienia swojego menu. Początkowo wybrany jest dzień. Oba warianty działają na pięciu wbudowanych mapach. Importowane pokoje GLB korzystają z własnej oprawy.

W Drukarni wybierz 6 na 6. Przejdź z ciepło oświetlonej hali offsetowej w stronę biura i wejdź na przeszklony most. Przy szybie słychać uderzenia deszczu. [Porównaj dzień z nocą](docs/compare.html#shift) · [Most po zmroku](docs/screens/night-bridge.jpg) · [Nocny dziedziniec](docs/screens/night-yard.jpg).

[Zobacz na suwaku cienie i odbicia postaci](docs/compare.html#light). W **Hali 02** na Ultra spójrz na drugą stronę kałuży. Bot odbija się w wodzie, gdy do niej podchodzi. Na Wysokiej i Ultra skocz na stos [arkuszy przy maszynie](docs/screens/proofs.jpg) i porównaj efekt z wślizgiem.

## Ruch i podłoże

Wybierz **Graj z botem** i Halę 02. Przytrzymaj W przez chwilę, potem wciśnij **V**. Spróbuj skręcić klawiszem A lub D i przerwać ślizg za pomocą S. Ze skoku w biegu możesz też przejść do ślizgu. Trzymaj W i wciśnij V tuż przed zetknięciem z podłożem. Gra zapamięta naciśnięcie przez siedem kroków symulacji, czyli około 117 ms. Powtórz próbę na mokrym betonie pod świetlikiem po prawej od startu. Słychać kroki w wodzie, widać fale i da się przejechać nieco dalej. [Widok z boku](docs/screens/slide.jpg) · [Odbicia na Ultra](docs/screens/pool.jpg) · [Zasady ruchu](docs/characters.md).

## Żywa linia produkcyjna

Wybierz **Drukarnię** i uruchom lokalny mecz 6 na 6. Pozostałe miejsca zajmą boty. W hali offsetowej obejrzyj [pracującą linię drukarską](docs/screens/press.jpg) z bliska. Papier przechodzi przez wałki, a dźwięk zmienia położenie, gdy przechodzisz wzdłuż maszyny. Zobacz, jak zmienia się kolor rękawa, gdy przejdziesz spod pomostu w stronę okien.

Upuść przedmiot w ruchu, potem przy krawędzi podestu. Przedmioty zachowują część pędu, opadają na odpowiedni poziom i wydają dźwięk przy kontakcie z powierzchnią. Gracz w zasięgu może je przejąć od razu.

## Widok postaci i mokre ślady

W Hali 02 wybierz trening z nieruchomym botem. Spójrz w dół na schodach po prawej stronie lub podczas [ślizgu](docs/screens/boots-slide.jpg). Zobaczysz pracę nóg, stóp i ochraniaczy. W świetle okien od jakości Średnia widać [cień całej sylwetki](docs/screens/shadow.jpg). Po przebiegnięciu przez wodę obejrzyj się za siebie. Przez kilka sekund na betonie widać [odciski mokrych podeszw](docs/screens/treads.jpg).

## Wspinanie i kontakt z otoczeniem

Wybierz pojedynek z nieruchomym botem w Hali 02. Podejdź do niższego ładunku, który stoi po prawej od startu pierwszej drużyny. Przy krawędzi skrzyni pojawi się podpowiedź. Wciśnij **W i Spację**. Postać oprze dłonie na krawędzi i wejdzie na górę. Naciśnięcie **S** przerywa ruch. W innych miejscach Spacja nadal uruchamia skok. Gra uwzględnia zmianę klawiszy w ustawieniach.

Zegarek na lewym rękawie pokazuje czas i zdrowie. Podejdź do prasy, obróć się i odsuń. Ręce cofają się przy przeszkodzie. W Drukarni dodatkowe niższe ładunki stoją po obu stronach w każdej z dużych hal. [Obrazy z gry i opis ruchu](docs/characters.md).

## Wybór grafiki

Dla największej szczegółowości wybierz **Ustawienia → Jakość obrazu → Ultra**. Świeży profil używa Ultra. Gra zachowuje wybór zapisany przez wcześniejszą wersję. Jeżeli po aktualizacji masz otwartą starą kartę, odśwież ją przed wejściem do pokoju. Klient i serwer korzystają teraz z protokołu 14.

| Profil | Maksymalna rozdzielczość | Co widać |
| --- | --- | --- |
| Niska | 1280 × 720 | Podstawowe materiały i prostsze światło |
| Średnia | 1600 × 900 | Dynamiczne cienie, dodatkowe detale posadzki, wygładzanie FXAA |
| Wysoka | 1920 × 1080 | Kierunkowe światło odbite, przyciemnienie wnęk, dym przestrzenny, widok za oknami, ruchome drogowskazy i plakaty, luźne kartki, praca linii drukarskiej, tkaniny i odbicia hali na goglach |
| Ultra | 2560 × 1440 | Pył w świetle okien, więcej próbek światła i dymu, cienie 4096 × 4096, odbicia hali na betonie i falującej wodzie, lokalne cienie przy drobnych przedmiotach, renderowanie powyżej rozdzielczości okna na ekranach 1× |

W **Diagnostyce** uruchom test grafiki, aby porównać profile na własnym ekranie. Test używa pełnej Drukarni i pory wybranej w menu trybu. Podczas gry naciśnij **P**. Zmiana liczby wyświetlanych klatek nie zmienia częstotliwości pracy serwera. Wysoka i Ultra wymagają obsługi renderowania do tekstur zmiennoprzecinkowych dla pełnego zestawu efektów.

## Lokalna kopia przy małej ilości miejsca w Dockerze

To opcja dla istniejącej instalacji, w której narzędzie `local:snapshot` utworzyło już plik `.local-game/snapshot.json`. Kopie lokalne nie są częścią wydania. Do pierwszej instalacji użyj [szybkiego startu](#szybki-start-na-jednym-komputerze). Gotową kopię uruchomisz poniższym poleceniem.

```sh
docker compose -f compose.local.yaml -f .local-game/snapshot.json up -d --no-build --pull never --wait
```

Grę zatrzymasz poleceniem `docker compose -f compose.local.yaml -f .local-game/snapshot.json stop`.

[Utworzenie następnej kopii](tools/localSnapshot.ts) wymaga działającego kontenera projektu, tych samych bibliotek według `package-lock.json`, zgodnej architektury i dostępnego lokalnie obrazu Node 26. Najpierw wykonaj `BS_NODE_IMAGE=node:26.4.0-bookworm-slim npm run local:snapshot`. Potem powtórz powyższe polecenie z `up`. Wersje są rozdzielone w katalogu `.local-game` poza Git. Plik `snapshot.json` zawiera bezwzględne ścieżki komputera. Każda kopia zajmuje około 27 MB miejsca na Macu. Nie przenoś katalogu używanego przez kontener. Po zmianie zależności potrzebujesz pełnego obrazu. Do wdrożenia na innym serwerze użyj [instrukcji LAN](docs/lan.md).

<a id="na-tym-macu-przez-docker-compose"></a>

## Na jednym komputerze przez Docker Compose

Uruchom Docker Desktop z silnikiem w wersji co najmniej 28. Otwórz Terminal i wykonaj poniższe polecenia. Do pierwszego zbudowania obrazu potrzebny jest internet. Node.js na hoście nie jest wymagany do uruchomienia gry z Compose.

```sh
# Uruchom w katalogu zawierającym compose.local.yaml
docker compose -f compose.local.yaml up -d --build --wait
docker compose -f compose.local.yaml ps
```

1. Otwórz [graj na tym komputerze](http://127.0.0.1:4783/) i włącz akcelerację sprzętową przeglądarki. Muzyka menu startuje po pierwszej interakcji. Cztery suwaki miksera znajdziesz w **Ustawieniach**.
2. Wybierz **Graj z botem**. Domyślna Hala 02 jest większa i ma dwa dojścia na podest. Na kafelku mapy możesz wrócić do krótszej Hali 01. Strzałki przy poziomie trudności zmieniają zachowanie bota.
3. Na kafelku mapy wybierz **Punkty A/B** lub **Ewakuację** i **6 na 6**. Wciśnij **Graj z botami**, żeby sprawdzić pełną Drukarnię z mostem. **Graj w LAN** pozwala przećwiczyć wspólne lobby również w dwóch kartach na tym Macu. Pierwszy gracz wybiera tryb.
4. W **Diagnostyce** ustaw aktywnego, ruchomego lub nieruchomego bota oraz model startowy pojedynku. Zmiany dotyczą następnego meczu. Po ćwiczeniu przywróć profil **Aktywny**. Gra zapamiętuje preferencje w przeglądarce.

Konfiguracja `compose.local.yaml` publikuje port tylko na `127.0.0.1`. Inne stanowiska wymagają [konfiguracji prywatnego LAN](docs/lan.md), wspólnego hasła i HTTPS. Gra nie wysyła zaproszeń. Przygotuj tę konfigurację przed sesją w firmie.

| Czynność | Polecenie z katalogu projektu |
| --- | --- |
| Ponowny start bez internetu po zbudowaniu | `docker compose -f compose.local.yaml up -d --no-build --pull never --wait` |
| Zatrzymanie | `docker compose -f compose.local.yaml stop` |
| Podgląd błędów | `docker compose -f compose.local.yaml logs --tail 60 game` |
| Inny port, np. 4784 | `LOCAL_PORT=4784 docker compose -f compose.local.yaml up -d --wait` |
| Aktualizacja po zmianie kodu | `docker compose -f compose.local.yaml up -d --build --wait` |

Jeśli podczas budowania pojawi się `no space left on device`, sprawdź dostępne miejsce w Docker Desktop i `docker system df`. Limit obrazu dysku Dockera jest niezależny od wolnego miejsca w macOS. W razie potrzeby powiększ limit w ustawieniach Docker Desktop. Zachowaj dane pozostałych usług.

Przy konflikcie portu zatrzymaj poprzednią instancję lub wybierz inny port i używaj tego samego `LOCAL_PORT` przy kolejnych poleceniach. Jeśli stan to `unhealthy`, sprawdź logi i weryfikację własnej mapy. Odśwież stronę po aktualizacji serwera. Kontener może wznowić działanie po restarcie Dockera. Mecze i sesje są w pamięci, więc zatrzymanie usługi kończy grę.

## Sterowanie

| Klawisz | Działanie |
| --- | --- |
| WASD, mysz | Ruch i obrót widoku |
| Shift, Ctrl lub C, Spacja | Cichy chód, kucanie i skok |
| V w biegu, S | Ślizg po rozbiegu, przerwanie ślizgu lub wspinania |
| E przy drabinie, W / S, Spacja | Wejście lub zejście, zmiana kierunku, odskok |
| W + Spacja przy skrzyni lub przytrzymane z rozbiegu, S | Wspinanie, chwyt w locie i przerwanie wspinania |
| LPM, PPM | Strzał oraz dwa przybliżenia i powrót w modelu Raster L5 |
| R, Q, kółko | Przeładowanie, poprzedni przedmiot, kolejny dostępny przedmiot |
| 1, 2, 3, 4 | Główny, boczny, Impuls, kolejne efekty |
| 5, E | Wybór modułu i aktywacja przez przytrzymanie LPM na celu, uniwersalna interakcja przez E |
| F w Ewakuacji | Zatrzymanie lub przywołanie prowadzonych osób |
| G | Upuszczenie modułu misji, w pozostałych sytuacjach aktualnego wymiennego przedmiotu |
| B, M, Tab | Zakupy, wybór drużyny, tabela podczas przytrzymania |
| LPM po eliminacji | Obserwacja kolejnego żyjącego sojusznika |
| P, Esc | Pomiary oraz menu i zwolnienie myszy |
| Enter gospodarza | Start z lobby lub skrócenie rozgrzewki |

W **Sterowaniu** zmienisz klawisze, w **Ustawieniach** czułość myszy i lunety, głośność, jakość i limit FPS. Poza pełnym ekranem najwygodniej kucać przez C, gdyż Ctrl + W może zamknąć kartę. Jeśli przeglądarka nie przejmie kursora, środkowy przycisk ponawia próbę, a przytrzymanie PPM i przeciągnięcie obraca widok. Po zmianie karty wybierz **Wróć do gry**. Esc zatrzymuje grę solo. W LAN czas nadal płynie.

## Mecz

- **Pojedynek** trwa do pięciu punktów. Po trzech sekundach startu każdy ma jedno życie i 60 sekund. W LAN gra czeka na drugą osobę.
- **Drukarnia** obsługuje 2 na 2, 3 na 3 i 6 na 6. **Terminal Północny** obsługuje 6 na 6 i 12 na 12. Wspólne lobby pokazuje składy przed startem i umożliwia przejście na miejsce bota. Gracze trafiają do strony z mniejszą liczbą ludzi. Gospodarz uruchamia rozgrzewkę na 15 sekund, może skrócić ją Enterem, zrestartować mecz przez Esc albo wybrać rewanż. Przy wyjściu gospodarza funkcję przejmuje inna osoba. Dołączający podczas rundy przejmują miejsce od kolejnej rundy.
- Niebiescy to T, pomarańczowi to CT. Jedno życie na rundę. Cztery wygrane kończą mecz, po sześciu rundach możliwy jest remis. Po trzeciej rundzie zespoły zamieniają strony wraz z punktami. Radar pokazuje drużynę, wyższy lub niższy poziom oraz cele. Złota obwódka oznacza nosiciela modułu.
- Kupuj w strefie startowej przez 10 sekund przygotowań i 5 sekund po starcie. Zaczynasz z 2200 kr. Saldo ma limit 6000 kr. Wygrana daje 2200, pozostałe wyniki 1400, eliminacja 250 i asysta 100. Inny gracz z co najmniej 25 punktami obrażeń zadanymi w ostatnich 10 sekundach przed eliminacją dostaje asystę. Aktywacja, rozbrojenie i odprowadzenie każdej osoby dają po 300. Ocalali zachowują wyposażenie. Zmiana stron resetuje wyposażenie i środki.
- **Punkty A/B** dają na aktywację 150 sekund na Terminalu i 70 sekund w Drukarni. W Drukarni Małej jest jeden cel A i 55 sekund. Losowy gracz T otrzymuje moduł. Podejdź do upuszczonego modułu jako T, aby go przejąć. Aktywacja w strefie wymaga 3 sekund trzymania E. CT ma wtedy 25 sekund na rozbrojenie przez przytrzymanie E przy module przez 5 sekund. Po aktywacji eliminacja wszystkich T nie przerywa odliczania. Przed aktywacją czas działa na rzecz CT.
- **Ewakuacja** wymaga od CT podejścia do dwóch osób i przytrzymania E przez pół sekundy przy każdej. Doprowadź obie do znacznika **WYJŚCIE**. Utrata opiekuna przerywa eskortę. Czas działa na rzecz T.
- **Pancerz** daje 100 pkt ochrony środkowej strefy. **Hełm** łagodzi jedno trafienie górnej strefy. **Fala**, **Dym** i **Błysk** to jednorazowe efekty. Dym zasłania graczy według tego samego kryterium przy każdej jakości obrazu.

## Szybka próba porównawcza

Wybierz Halę 01 i nieruchomego bota. Włącz P i obrysy. Porównaj limit 30 i 60 FPS przy tych samych ustawieniach modelu, hamowania i ziarna. Przez 30 sekund zatrzymuj się po ruchu w bok i klikaj pojedynczo, przez kolejne 30 sekund porównuj krótkie i długie serie. Na ostatnie 30 sekund wybierz bota ruchomego. Osobno sprawdź oba powiększenia Raster L5. Zapisz pomiary przez **Esc → Diagnostyka → Pobierz pomiary**. Zanotuj liczbę niejasnych chybień, zauważalnych korekt oraz ocenę kontroli w skali 1–5. W kolejnej parze prób zmień tylko hamowanie A/B. Złote obrysy pokazują aktualne strefy, turkusowe pozycję z chwili trafienia odtworzoną przez serwer.

## Dla programisty

Node.js 26 jest potrzebny do pracy bez kontenera i narzędzi importu. Uruchom `npm ci`, potem `npm run build` i `npm start`. Polecenie `npm run dev` uruchamia Vite i serwer na tym samym porcie. Zmienna `PORT=4784` pozwala użyć innego portu. Otwieranie pliku HTML z dysku pomija proces symulacji.

- [Karta odbioru](PROGRESS.md) i [wymagania](BROWSER_STRIKE.md)
- [Instalacja gry w sieci firmy](docs/lan.md) i [scenariusz spotkania](docs/playtest.md)
- [Import map ze skanów](docs/maps.md)
- [Mapy, czasy przejść i boty](docs/layout.md)
- [Raport testów i pomiarów](docs/testing.md)
- [Modele](docs/characters.md), [grafika](docs/art.md), [dźwięk i muzyka](docs/music.md) i [licencje zależności](public/credits.txt)
