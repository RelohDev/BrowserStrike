# Postacie i wyposażenie

![Zbliżenie stroju i odczyt na zegarku w Drukarni](screens/portrait.jpg)

## Chwyt w locie i podwieszone tablice w 0.18

[Kontroler ruchu](../src/shared/motion.ts) zapisuje wysokość wybicia podczas biegu z wciśniętymi klawiszami ruchu do przodu i skoku. [Chwyt](../src/shared/climb.ts) wymaga prędkości w kierunku skrzyni co najmniej 2,6 m/s, fazy wznoszenia i krawędzi w odległości do 65 cm. Gra sprawdza wysokość 0,76–1,46 m od poziomu wybicia, miejsce na stopy i wolny prześwit. Puszczenie klawisza przed chwytem, zeskok bez wybicia, kucanie i cichy chód wyłączają tę pomoc. Podciąganie z miejsca pozostaje dostępne do 81 cm od brzegu.

Przy rozbiegu czas wejścia zależy od prędkości i wysokości osiągniętej przy chwycie. Krzywa podciągania uwzględnia prędkość wznoszenia. Ugięcie kolan zmienia wysokość kapsuły, oczu i miednicy. W fazie oparcia dłonie trzymają stałe punkty w świecie. Po ukończeniu ruchu z wciśniętym klawiszem biegu do przodu postać zachowuje do 56% prędkości podejścia. Po obróceniu się w przeciwną stronę lub zwolnieniu biegu postać zatrzymuje się. Protokół 13 przesyła stan wybicia i parametry podciągania. Serwer odróżnia odgłos złapania krawędzi od wybicia. [Testy z pakietami i przeszkodami](../tests/reach.test.ts).

[Zawieszenie](../src/client/suspension.ts) jest wahadłem fizycznym. Rozstaw uchwytów uniemożliwia obrót wokół pionowej osi, a pochylenie zależy od odległości środka masy od osi zawieszenia, wysokości i grubości ramy. Krok wynosi 1/120 s. Napędza je podmuch z wentylacji, pobliski bieg i impuls lądowania obserwowanej postaci. Przechył ograniczają tłumienie i odboje. Ruch tablic jest lokalny i nie przekazuje informacji o innych uczestnikach. [Próby prześwitu i tłumienia](../tests/suspension.test.ts).

## Załoga i ruch w 0.17

[Pracownik przy prasie](screens/worker-17.jpg) · [Brygadzista](screens/foreman-17.jpg) · [Obie postacie](screens/escort-17.jpg) · [Noc](screens/night-worker-17.jpg)

[Profil głowy](../src/client/workerHead.ts) powstaje z przekrojów od czubka czaszki do podbródka. Głębokość zmienia się w okolicy oczu, nosa, skroni, ust i żuchwy. Profile mają różną szerokość i proporcje. Osobne powierzchnie tworzą uszy i powieki. W bliskim modelu ruch górnych powiek korzysta z osobnego przegubu. Tęczówki pozostają na powierzchni twarzy. Kierunek spojrzenia wyznacza obrót głowy. Wariant daleki ma uproszczone przekroje i pomija mrugnięcia.

[Rękawice i kurtki](../src/client/workJacket.ts) mają uformowane palce, odblaskowe pasy, zamki, kieszenie i identyfikatory. [Zawieszona karta](../src/client/passMotion.ts) reaguje na przyspieszenie w lokalnych osiach tułowia, hamowanie i pochylenie. Jej wychylenie ograniczają klips i płaszczyzna piersi. Kontakt jest przybliżony i nie obejmuje kolizji z każdym fałdem kurtki. Krok całkowania wynosi najwyżej 1/120 s. Pauza zatrzymuje ruch.

[Serwer](../src/server/escort.ts) wyznacza obrót ciała na podstawie faktycznego przemieszczenia kapsuły po kontakcie z otoczeniem. W pobliżu przewodnika głowa może obrócić się w jego stronę. Klient [interpoluje ruch](../src/client/sampleEscort.ts) i obrót wraz z licznikiem kroków z tych samych pakietów co ruch graczy. Po utracie opiekuna postać wyhamowuje i kończy lądowanie. Odgłos kroków biegnącego pracownika dochodzi z punktu pod jego stopami.

Odstęp w grupie jest regulowany prędkością. Dwie osoby idące jedna za drugą starają się zostawić sobie około 91 cm. Zbiegające się ścieżki mogą się przecinać. Postacie nie wypychają się na siłę z ciasnych miejsc. Osoba czekająca po poleceniu **F** zostaje przypisana do opiekuna aż do kolejnego sygnału, przejęcia przez sojusznika albo utraty opiekuna. Przekazanie wymaga podejścia i 30 kolejnych kroków interakcji. Przy zmianie klienta na bota zastępca wznawia prowadzenie.

## Ślizg na schodach w 0.16

[Symulacja ruchu](../src/shared/slide.ts) oblicza prędkość w płaszczyźnie pochyłości, przyspieszenie w dół i tarcie zależne od nacisku. Nachylenie wygasa na końcach biegu schodów. Prędkość po powierzchni ma górną granicę 6,6 m/s. W projekcie przyspieszenie pionowe gracza wynosi 18 m/s². To wartość dobrana dla gry. Podczas [zjazdu](screens/boots-descent-16.jpg) wysunięta noga zmienia kąt, a położenie podeszwy uwzględnia powierzchnię stopnia.

Wspólna symulacja klienta i serwera wymaga protokołu 11. [Testy](../tests/stairs.test.ts) sprawdzają, czy skręt i hamowanie po przesłaniu pozycji z serwera dadzą ten sam wynik na kliencie.

## Ruch na stopniach w 0.15

[Schody](../src/shared/stairs.ts) zbudowane w grze prowadzą kapsułę postaci po ciągłej powierzchni. Jej początek uwzględnia promień kapsuły, nachylenie i margines kolizji. Stopnie pozostają w geometrii pod stopami, przy wyznaczaniu podłoża, ruchu przedmiotów i sprawdzaniu widoczności. Własne mapy zachowują kolizje z pliku. Zmiana ruchu wymaga protokołu 10 po obu stronach.

[Interpolacja](../src/client/samplePose.ts) pokazuje położenie z przedziału pomiędzy kolejnymi krokami symulacji. Ruch własnej postaci na ekranie może być opóźniony o jeden krok, do 16,7 ms. Obrót myszy, przyciski i wynik korzystają z najnowszego stanu. Po przerwie, skoku pozycji, zmianie rundy lub odrodzeniu gra przechodzi od razu do nowego stanu. Obliczenia fizyki nadal przebiegają w 60 krokach na sekundę.

## Bieg po torze

![Ruch rąk i oznaczenia biegacza w nocnej hali](screens/night-runner.jpg)

W [treningu solo](../README.md#tor-przeszkód-w-hali-02) zegar i zaliczenie punktów kontroluje [serwer](../src/shared/course.ts). Oba tory startowe prowadzą do tych samych ośmiu stref. [Bot](../src/server/paceRunner.ts) skręca, hamuje i wysyła polecenia ruchu do tej samej symulacji co gracz. Na torze obowiązuje wspólne hamowanie 40. Ustawienie z diagnostyki pojedynku zostaje zachowane dla innych trybów. Postacie mogą się minąć, nawet gdy stoją na tej samej skrzyni.

W [widoku biegacza](../src/client/climbingHands.ts) rytm ramion pochodzi z kroków, a dłonie cofają się przy przeszkodach. Podczas wspinania dłonie otwierają się, po chwili wracają do swobodnego ułożenia. [Kamizelka z numerem 02](screens/runner.jpg) i wszyte pasy poruszają się razem z tułowiem. Gdy punkt znika za przeszkodą, kierunek pokazuje strzałka. Ruchome oznaczenia w świecie gry nie wpływają na kolizje.

## Lądowanie i ruch w wersji 0.13

Trzymaj W w skoku z rozbiegu. Podczas opadania wciśnij V tuż przed lądowaniem. [Sterowanie](../src/shared/slide.ts) zapamięta naciśnięcie na siedem kroków po 1/60 s. W pierwszym kroku po kontakcie z podłogą sprawdzi ponownie kierunek, prędkość i dostępność ślizgu. Po zderzeniu ze ścianą, puszczeniu W lub naciśnięciu S rezygnuje z manewru. Trzymanie V od początku skoku nie wywoła automatycznego ślizgu. Licznik jest częścią migawki serwera w protokole 9.

[Zanikanie postaci](screens/fade-13.jpg) trwa 0,38 s pod koniec symulacji upadku. Program stopniowo zmniejsza udział widocznych pikseli na ekranie i w odbiciu. W zbliżeniu można dostrzec drobne ziarno.

## Widok gracza w wersji 0.11

![Pozycja nóg i buta w chwili ślizgu](screens/boots-slide.jpg)

[Buty i nogi](../src/client/rigActor.ts) podążają za szkieletem postaci. Przy patrzeniu w dół widać nogawki, pas, kieszenie, ochraniacze, język buta i sznurowanie. Górna część sylwetki trafia wyłącznie do mapy cienia. Ręce nadal korzystają z osobnej animacji. Biodra w widoku gracza są nieco cofnięte, aby nie przesłoniły stóp. Położenie oczu i rozstrzyganie trafień pozostają po stronie symulacji.

[Ustawianie stóp](../src/client/legs.ts) uwzględnia obrys buta, wysokość stopnia i krawędź przeszkody. Osobny kierunek zgięcia dla każdej nogi utrzymuje rozstaw kolan. Wysięg nogi ogranicza długość uda i podudzia. Głębokie ugięcie, strome krawędzie oraz nagłe zmiany kierunku są przybliżeniem animacyjnym. Kolizje z mapą nadal oblicza kapsuła Rapiera.

[Wspólny licznik](../src/shared/pace.ts) przesuwa się zależnie od rzeczywistej drogi po ziemi. W biegu przy 5 m/s krok ma około 1,47 m. Poprzednio dźwięk rozlegał się co 1,77 m. Od częstotliwości biegu zależy też to, co usłyszą boty. Chód i skradanie pozostają ciche. Kroku nie nalicza się w locie, podczas wspinania i ślizgu. Ruch rękawów, kontakt buta z podłożem i fale w kałuży korzystają z tej samej fazy. Dźwięk od serwera może dotrzeć z opóźnieniem sieci.

Po wyjściu z wody każda podeszwa zostawia coraz słabsze ślady na parterze. Odciski znikają po 5,2 s czasu gry. [Lokalna historia](../src/client/ripples.ts) przechowuje maksymalnie 12 śladów bieżącej postaci. Zmiana obserwowanego gracza i rozpoczęcie rundy czyszczą ślady.

[Schody](screens/boots-stair.jpg) · [Przysiad](screens/boots-crouch.jpg) · [Cień w Hali 02](screens/shadow.jpg) · [Mokry ślad](screens/treads.jpg)

## Ślizg po rozbiegu w wersji 0.9

![Ślizg w hali Ekspedycji](screens/slide.jpg)

Domyślnie przytrzymaj W i wciśnij V po osiągnięciu biegu. Zwolnienie W pozwoli dokończyć manewr, A i D delikatnie zmieniają kierunek. Naciśnięcie S przerywa ruch, także przy wciśniętym W. Ślizg można przypisać do innego klawisza w Sterowaniu. Jeżeli w starszej konfiguracji V było zajęte, gra automatycznie przypisuje wolną literę.

[Wspólna symulacja](../src/shared/slide.ts) wymaga kontaktu z podłożem i prędkości powyżej 4,12 m/s. Ślizg zajmuje najwyżej 34 kroki symulacji, czyli 0,57 s. Do ponownego użycia potrzeba 0,7 s od zakończenia i kolejnego naciśnięcia. Przy prędkości początkowej 5 m/s na płaskiej powierzchni droga wynosi około 1,42 m na wykładzinie, 1,97 m na betonie, 2,10 m na metalu i 2,32 m na wodzie. Przejazd przez krawędź kałuży zmienia tarcie w głębi manewru. Utrata oparcia i wyhamowanie przy ścianie kończą ślizg.

Rapier obniża kapsułę tak jak przy kucaniu. Kamera przechyla się o maksymalnie 1,6°. Postać podpiera się wysuniętą nogą, zginając ją przed przeszkodą. Inni gracze widzą tę samą fazę ruchu, boty słyszą początek ślizgu. Boty same korzystają z chodzenia i wspinania. Ślizg inicjuje gracz.

## Upuszczanie przedmiotów w wersji 0.8

![Przedmioty po kontakcie z posadzką](screens/drop.jpg)

Serwer ustala [miejsce spoczynku](../src/shared/drop.ts) z uwzględnieniem prędkości gracza, kierunku ruchu, najbliższych ścian i wysokości podparcia. Klient odtwarza z chwili wypuszczenia opadanie i dwa tłumione odbicia. Słychać pierwszy kontakt z materiałem posadzki. Pobliski gracz może przejąć przedmiot od razu. Moduł misji opada pionowo, dzięki czemu miejsce jego odzyskania pozostaje na trasie bota. Opis startu znika z transmisji po 2,5 s. Animacja korzysta z czasu symulacji i zatrzymuje się w pauzie.

## Ruch w wersji 0.7

**Wspinanie.** Podejdź do niższej skrzyni w Hali 02 albo do bocznego ładunku w Drukarni. Stań przodem do płaskiej krawędzi. Gdy pojawi się podpowiedź, użyj ruchu do przodu i skoku. Domyślne klawisze to W i Spacja. Cofnięcie przerywa wejście. Przez 40 kroków symulacji, czyli około 0,67 s, ręce są zajęte. Podczas wejścia przeładowanie zostaje przerwane.

![Oparcie dłoni na krawędzi w Hali 02](screens/climb.jpg)

[Wyszukiwanie krawędzi](../src/shared/climb.ts) obsługuje skrzynie o wysokości od 0,76 do 1,46 m względem stóp. Sprawdza zapas miejsca na całej drodze i odrzuca zbyt wąskie powierzchnie oraz narożniki. [Kontroler Rapier](../src/shared/motion.ts) rozstrzyga kolizje w każdym kroku. Pozycja, kierunek, wysokość i faza ruchu są częścią stanu przesyłanego z serwera. Klient może odtworzyć podciąganie z dowolnej otrzymanej klatki symulacji.

**Podparcie.** [Faza kroku](../src/client/stride.ts) zależy od przebytej drogi. Każdy but ma własny punkt oparcia w świecie. Kostka, kolano i biodro podążają za krokiem i różnicą poziomów. Po stronie gracza obrót kamery i bliskość stałych przeszkód wpływają na pozycję rąk. [Zegarek](../src/client/wrist.ts) odczytuje czas z rundy, a dziesięć segmentów pokazuje pozostałe zdrowie.

**Upadek.** Krótka reakcja na kontakt zależy od kierunku, strefy i siły impulsu. Po eliminacji [symulacja](../src/client/fall.ts) przejmuje rzeczywistą pozę i prędkość. Dziewiętnaście punktów styka się z bryłami poziomu w krokach po 1/120 s. [Szkielet](../src/client/puppet.ts) zachowuje długości segmentów i dostosowuje położenie do schodów oraz przeszkód. Odgłos powstaje przy pierwszym mocniejszym kontakcie tułowia z podłożem. Po ustaniu ruchu obliczenia są wstrzymywane. Postać stopniowo znika po 3,8 s lub wcześniej, jeśli rozpocznie się kolejna runda.

![Pozycja po upadku w ekspedycji](screens/rest.jpg)

Gracze mogą zobaczyć nieco inne ułożenie postaci po eliminacji, ponieważ klient zaczyna od ostatniej widocznej pozy. Taki model nie blokuje przejścia i nie zmienia rozstrzygniętego przez serwer wyniku. Skośne krawędzie siatek dekoracyjnych i luźne elementy stroju mogą miejscami nachodzić na podłoże.

## Warianty

Obie drużyny korzystają z jednego szkieletu o 17 kościach. Gracz T ma chłodny mundur i błękitną opaskę, gracz CT nosi cieplejszą odzież z miedzianą opaską. Dodatkowe elementy stroju zmieniają kontur ramion, głowy i pleców. Serwer wyznacza strefy trafień jednakowo dla wszystkich strojów. Osobny model pracownika drukarni ma kamizelkę odblaskową i swobodnie opuszczone ręce.

| Wariant w ustawieniach | T | CT |
| --- | --- | --- |
| Standard | Nauszniki i mikrofon | Chusta i wysoki kołnierz |
| Piasek | Daszek, ukośny pas i torba | Kaptur i fałdy kurtki na plecach |
| Grafit | Kaptur i fałdy kurtki na plecach | Plecak ze zwiniętym narzutnikiem |
| Stal | Chusta i wysoki kołnierz | Nauszniki i mikrofon |
| Miedź | Plecak ze zwiniętym narzutnikiem | Daszek, ukośny pas i torba |

Biodra, kolana i kostki dopasowują się do wysokości przysiadu, kierunku ruchu i fazy kroku. Klatka piersiowa, głowa, barki, łokcie i nadgarstki mają osobne przeguby. Pancerz i hełm pojawiają się po zakupie. Animacje trafienia i upadku korzystają ze zdarzeń serwera.

Widok pierwszoosobowy ma osobno wymodelowane palce, kciuki, dłonie, mankiety i rękawy. Pozycja lewej ręki zależy od trzymanego przedmiotu. W zestawie jest trzynaście modeli wyposażenia i moduł rejestracji odbitki z wyświetlaczem M 05. Wyświetlacz i jego dioda mają własną emisję.

## Geometria i materiały

Profile ciał, obudów, butów i palców są zapisane bezpośrednio w plikach źródłowych klienta. Na ustawieniach Niska i Średnia atlas PBR o wymiarach 768 × 768 zawiera m.in. sploty tkanin, skórę, gumę, emalię i metal. Klient generuje mapę koloru, mapę normalnych, wspólną mapę metaliczności i chropowatości oraz niewielką mapę odbić. Geometria, wzory, naszywki, oznaczenia urządzeń i animacje powstały dla Browser Strike. Działają lokalnie i korzystają z Babylon.js na licencji Apache-2.0.

Postać przechodzi na uproszczoną siatkę po przekroczeniu 15 metrów i wraca do pełnej poniżej 12 metrów. Jedna siatka zawiera ciało, ubiór i ochronę, a trzymany przedmiot korzysta z osobnej siatki. Powtarzające się stroje i wyposażenie współdzielą geometrię na danej mapie. Na Wysokiej i Ultra model przedmiotu w rękach innego gracza przełącza się na dokładniejszy poniżej 3,9 m, a wraca do lżejszego powyżej 5 m. Po upuszczeniu korzysta z uproszczonej wersji.

W 0.6.0 siatki tkanin dostały dodatkowe przekroje, fałdy i przeszycia. Kształt ubrania powstaje raz, przy tworzeniu modelu. Najbliższe postacie próbkują wysokość podłoża pod każdą stopą. Po lądowaniu ruch bioder zależy od prędkości kontaktu. Dłonie gracza podążają za kierunkiem bezwładności. [Sprężyny z tłumieniem krytycznym](../src/client/camera.ts) korzystają z czasu rzeczywistego. Ruch kamery i animacje nie zmieniają obliczanych przez serwer stref postaci.


Na Wysokiej i Ultra rozmiar atlasu rośnie do 1536 × 1536. Z lokalnego wzorca klient wyprowadza barwę, normalne i chropowatość tkaniny, skóry, przeszyć i przetarć metalu. [Odbicie](../src/client/rigSurface.ts) powstaje z sześciu widoków statycznego wnętrza. Obraz w goglach reaguje na obrót głowy. Punkt rejestracji odbicia jest stały na danej mapie. Własne mapy GLB używają uproszczonego odbicia studyjnego.
