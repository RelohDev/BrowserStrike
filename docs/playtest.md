# Pierwsza sesja firmowa · Browser Strike 0.20.0

**Cel sesji** to sprawdzenie, czy na prawdziwych komputerach łatwo wejść do meczu, płynnie sterować i zrozumieć rozstrzygnięcie każdej rundy. Zacznij od dwóch stanowisk. Pozostałe osoby mogą dołączyć, gdy skończy się pojedynek. Na serwerze działa jedna wspólna arena LAN.

## Krótka rozgrzewka solo

Na kafelku mapy wybierz **Tor przeszkód • solo** i uruchom **Biegnij z botem**. W Hali 02 sprawdź, czy podpowiedzi ułatwiają wejście na skrzynię i ślizg. Pierwszą skrzynię spróbuj pokonać z rozbiegu, przytrzymując W i Spację po wcześniejszej podpowiedzi. Przy drugiej podejdź pod sam brzeg i wciśnij Spację z W. Porównaj prędkość po wejściu. Po drugiej wspinaczce trzeba zawrócić. Przy mecie zapisz, przy którym numerze strzałka była najmniej czytelna. Sprawdź Tab, pauzę i powtórkę klawiszem R. Po próbie wybierz ponownie tryb drużynowy.

Przed wyjściem z Hali 02 zwróć uwagę na plakaty i górny rząd okien na Wysokiej lub Ultra. Porównaj zmianę dzienną i nocną. Przy pauzie obraz powinien się zatrzymać, także na szybach.

## Przed przyjściem graczy

- Postępuj według [instrukcji LAN](lan.md). Potwierdź, że oba komputery widzą ten sam adres HTTPS bez ostrzeżeń i że wybrana podsieć jest dozwolona. Zły adres źródłowy powinien zostać odrzucony. Nie udostępniaj portów poza uzgodnioną siecią.
- Sprawdź miejsce na dysku Dockera, uruchomienie usług, hasło testowe, słuchawki i akcelerację WebGL 2. Używaj pseudonimów. Pomiary zostają lokalnie, aż zdecydujesz o ich przekazaniu.
- W menu wybierz **Diagnostyka → Test grafiki**. Na najsłabszym stanowisku zacznij od profilu Niska w 720p. Na mocniejszym sprawdź też Wysoką w 1080p. Zapisz JSON. Odnotuj model CPU, GPU, ilość RAM, system, wersję przeglądarki, rozdzielczość i Hz. Porównuj te same ustawienia.
- Na każdym stanowisku włącz krótki trening. Sprawdź pełny ekran, blokadę kursora, czułość, cichy chód i kucanie. Jeśli przeglądarka przechwytuje Ctrl + W, użyj C. Jedna osoba sprawdza odzyskanie sterowania po przejściu do innej karty.

- Na Wysokiej i Ultra obejrzyj cień przy stopach poruszającego się bota w Hali 02. Na Ultra podejdź do kałuży. Sprawdź, czy po zasłonięciu postaci dymem znika jej odbicie. W pauzie solo kartki poderwane po lądowaniu powinny zatrzymać się w miejscu.

- Spróbuj wylądować ze skoku w biegu, naciskając V tuż przed dotknięciem ziemi. W biurze porównaj czas na ekranie z czasem na zegarku. Po uderzeniu w szybę na moście sprawdź, czy pęknięcia kończą się przy ramach i czy słychać odłamki na podłodze.

## Scenariusz dla prowadzącego

| Próba | Czynności | Wynik do zapisania |
| --- | --- | --- |
| 1 na 1, ok. 5 min | Wybierz Halę 02 i **Graj w LAN**. Druga osoba dołącza pod tym samym adresem. Rozegraj trzy rundy. Na jednym komputerze na krótko przerwij połączenie z grą, pozostaw kartę otwartą i przywróć połączenie. | Po każdej rundzie zgodny wynik i tabela. Powrót do tego samego składu, bez powtórnego punktu. |
| Terminal Północny, 10–15 min | Wybierz 12 na 12. W lobby porównaj oba składy, a w rozgrzewce rozbijcie jedną szybę. Wejdź drabiną przy starcie i zejdź schodami. W drugiej próbie wróć po rozłączeniu w tej samej rundzie. | Zapisz liczbę ludzi, liczbę botów, czas pierwszego spotkania, FPS na wiadukcie i wśród kontenerów. Sprawdź spójność przejścia przez otwór, powrót szyby w nowej rundzie i oznaczenia wysokości na radarze. |
| Punkty A/B, 10–15 min | Wszyscy opuszczają poprzedni mecz przez menu. Gospodarz wybiera Drukarnię 6 na 6. Zacznij rozgrzewkę z botami. Jedna osoba niech dołączy dopiero po rozpoczęciu rundy. Zrób zakupy, sprawdź obie hale, schody, most i przejścia na parterze. | Nowa osoba przejmuje miejsce w kolejnej rundzie. Po trzech rundach zamiana stron i reset środków. Porównaj stan salda, obserwację sojuszników i ocenę położenia dźwięku. |
| Ewakuacja, 10–15 min | Wszyscy opuszczają poprzedni mecz. Uruchom ewakuację. Poprowadź dwie osoby. Naciśnij F, odejdź i przywołaj obie tym samym klawiszem. Zatrzymaj grupę ponownie i poproś drugiego gracza CT, żeby przejął jedną osobę, przytrzymując E. Sprawdź zmianę wysokości i przerwanie eskorty. | Zanotuj miejsca zatrzymania postaci, mylące znaczniki, nieczytelne komunikaty oraz zwycięzcę każdej rundy. |
| Porównanie, ok. 5 min | Powtórz [próbę 30 i 60 FPS](../README.md#szybka-próba-porównawcza). Oceń obydwa tempa i zapisz pomiary w menu pauzy. | Osobne oceny 1–5 dla ruchu, reakcji na kliknięcie, informacji o trafieniu, czytelności drużyn, dźwięku i muzyki. |

Wybierz Nocną zmianę na kafelku mapy. Przy kolejnym stanowisku pozostaw dzień. Utwórz pokój z pierwszego komputera. Po dołączeniu drugiego gracza obaj powinni zobaczyć noc. Sprawdź widoczność sylwetki w cieniu maszyny, przy pomarańczowym oświetleniu i w przejściu na moście. Porównaj dźwięk deszczu w pobliżu okna i na parterze. Suwak otoczenia powinien zmieniać go razem z odgłosem linii produkcyjnej.

W Hali 02 spójrz pionowo w dół. Zrób przysiad, skocz, potem idź po schodach, zatrzymując się w połowie. Oceń, czy obie stopy opierają się o stopnie, czy przy obrocie kamera nie wchodzi w ciało i czy ruch rękawów zgadza się z dźwiękiem biegu. Po przejściu przez wodę odwróć się. Odciski mają stopniowo zniknąć. Sprawdź też zmianę obserwowanego gracza po eliminacji.

Przebiegnij przez kałużę w Hali 02 i na suchej posadzce. Po rozbiegu wciśnij V na obu nawierzchniach. Sprawdź, czy słychać zmianę, czy ruch trwa nieco dłużej na wodzie i czy S przerywa ślizg również wtedy, gdy nadal trzymasz W. Przy drugim komputerze obserwuj pozycję nóg i powrót do biegu.

W Hali 02 sprawdź też wejście na niższą skrzynię. Przytrzymaj W i wciśnij Spację przy krawędzi, a kolejną próbę przerwij klawiszem S w połowie ruchu. Powtórz to samo w Drukarni przy innym graczu. Z obu stanowisk sprawdź ruch nóg, kontakt rękawic ze skrzynią oraz pozycję po zejściu. Przy zmianie jakości sprawdź, czy zegarek pozostaje czytelny.

Po wspólnej sesji zostaw na słabszym stanowisku mecz z 11 botami na co najmniej 30 minut. Graj kolejne rewanże. Eksportuj dane po każdym meczu lub w przerwie przed kolejnym. Diagnostyka zachowuje ostatnie 36 000 próbek. Przy 60 FPS to około 10 minut aktywnych rund. Restart gospodarza i rewanż z jego przycisku rozpoczynają na jego stanowisku nowy pomiar.

## Kryteria i notatka z błędu

Za problemy wstrzymujące szersze testy uznaj rozbieżny wynik, brak możliwości powrotu do rozgrywki, utratę sterowania, przejście przez zamkniętą przeszkodę albo trwałe zablokowanie celu. Na komputerze docelowym sprawdź minimum 30 FPS. Dla każdej próby porównaj także 1% low, p95 i p99 czasu klatki oraz liczbę i długość spadków. Zaznacz, czy przeglądarka straciła fokus. Powtórz nietypowy przypadek na tej samej mapie.

```text
Wersja, godzina i stanowisko
Mapa, tryb, liczba graczy i botów, strona, runda i czas na zegarze
CPU, GPU, RAM, system, przeglądarka, rozdzielczość, Hz, profil i limit FPS
Kroki prowadzące do problemu
Oczekiwany wynik i to, co zobaczyły obie strony
Czy da się powtórzyć i czy pomaga powrót z menu
Nazwa lokalnego pliku JSON, FPS, 1% low, p95, p99, spadki i ping
```

Przed przekazaniem zapisu usuń prywatne nazwy, adresy i widoczne dane z biura. Nigdy nie załączaj plików haseł, tokenów ani surowych skanów.
