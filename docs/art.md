# Grafika Browser Strike

## Drukarnia w silniku gry

[Porównaj dzień i noc w 0.10.0](compare.html#shift). Otwórz plik lokalnie w przeglądarce. Oba obrazy każdego ujęcia pochodzą z silnika WebGL 2, z kamery w tym samym położeniu. Etykiety pokazują jakość wybraną podczas zapisu. Biuro pokazuje tę samą jakość Wysoką w obu wydaniach. W zakładce Strój obie wersje pracują na Ultra. W polu **Porównanie** można też wybrać najstarsze kadry lub wersję 0.7.0 i zestawić je z 0.8.0. [Zbliżenia, materiały i wspinanie w wersji 0.7](characters.md).

![Prasa i nadruk w Drukarni na Ultra](screens/press.jpg)

## Okna i plakaty w 0.19.0

[Cztery porównania w dzień i nocą](compare.html#panes19) z Hali 01, Hali 02 oraz Drukarni. Na profilach Wysoka i Ultra górne okna i świetliki mają materiał z osadem, zbrojeniem i zmienną matowością. Nad ramami widać okucia, a na nocnej zmianie krople załamują obraz.

[Materiał szyb](../src/client/clerestory.ts) oblicza położenie obserwatora z aktualnej macierzy widoku. Dotyczy to także odbicia na posadzce i sześciu stron mapy odbić. Zależnie od odległości zmieniają się przesunięcia przewodów, [elewacji](../src/client/elevation.ts) i horyzontu. Rysunek warsztatów, drzew i kominów powstaje raz na scenę w teksturze 3072 × 896. Horyzont i osad wykorzystują dotychczasowe materiały `district`, `district-night` i `mill`. Zewnętrzny widok jest dekoracją. Okna wciąż zapisują głębię i zachowują pełną przesłonę. Most ma własne przeszklenie. [Podmuchy wiatru](../src/client/weather.ts) pobudzają dwie postaci drgań przewodów między podporami z krokiem 1/120 s.

[Autorskie plakaty](../src/client/posters.ts) „Forma”, „Noc jazzu”, „Barwa” i „Miasto po godzinach” korzystają z lokalnego kroju Barlow Condensed. Jedna tekstura 2048 × 2048 i jedna [siatka](../src/client/drape.ts) wystarczają na komplet. [Model arkusza](../src/client/broadside.ts) wyznacza ruch 70 punktów przy stałym kroku 1/90 s. Mocowanie górnej krawędzi, ograniczenia długości i ścinania oraz kontakt ze ścianą utrzymują kształt papieru. W promieniu 16 m od obserwatora reaguje on na nawiew i ruch oglądanej postaci. Dalej siatka zachowuje ostatnie ułożenie. Efekt pozostaje lokalny i nie przekazuje informacji o ruchu przeciwnika za ścianą.

![Plakat w Hali 02 na nocnej zmianie](screens/night-yard-paper-19.jpg)

## Oznaczenia i cienie w 0.18.0

[Cztery porównania wersji 0.17 i 0.18](compare.html#signs18) pokazują Drukarnię oraz Drukarnię Średnią w dzień i nocą. W obu wersjach użyto tych samych współrzędnych kamery i profilu Ultra. Widać nowe tablice po obu stronach mostu, przy prasie i w ekspedycji. Faza ruchu znaków, postaci, prasy i pyłu może się różnić.

[Malowanie oznaczeń](../src/client/signPaint.ts) korzysta z siedmiu autorskich piktogramów wektorowych i lokalnego kroju Barlow Condensed. Jedna tekstura 2048 × 2048 zawiera emalię ze śladami użytkowania i osobny pas próbek metalu. Druga, 512 × 512, określa świecenie liter, piktogramów i lampy. [Model](../src/client/signage.ts) ma walcowane obrzeża, śruby, oprawę i przegubowe zawiesie. Wysoka i Ultra przechowują wszystkie ruchome tablice w jednej siatce ze szkieletem. Każda ma własną oś obrotu. Na niższych profilach pozostają statyczne drogowskazy.

Na Ultra [nowy przebieg oświetlenia](../src/client/horizon.ts) wyznacza przesłonięcie światła z otoczenia w ośmiu kierunkach. W każdym wybiera najwyższy kąt z czterech próbek. W kierunku słońca lub lampy sprawdza jeszcze do 16 punktów. Cienie i światło rozproszone liczone są przy połowie szerokości i wysokości obrazu. Głębia ma 16 bitów w dwóch kanałach i krok 1/768 m. Przy odtwarzaniu dziewięć sąsiednich próbek dostaje wagi zależne od odległości od płaszczyzny danej powierzchni. Dzięki temu styk książki z blatem może pozostać ostry obok miękkiego cienia. Kolor materiału pochodzi z pełnej rozdzielczości.

To przybliżenie korzysta z widocznej głębi sceny. Obiekt spoza pola widzenia nie tworzy dodatkowego cienia kontaktowego. Pozostają duża mapa cieni i wcześniejsze obliczenia światła pośredniego. [Test stabilności](../tests/lightMotion.ts) mierzy zmianę obrazu przy małych obrotach kamery. Wyniki i ograniczenia są w [raporcie](testing.md).

## Pracownicy Drukarni w 0.17.0

[Cztery porównania z 0.16.0](compare.html#staff17) obejmują całą sylwetkę oraz zbliżenia przy dziennym i nocnym oświetleniu. [Model głowy i odzieży](characters.md) używa tej samej siatki szkieletowej co reszta postaci. Osobne współrzędne UV pokrywają twarz, uszy i powieki. Obie odmiany mieszczą się w istniejącym atlasie materiałów. Lokalny plik skóry wczytuje się przy pierwszym wyświetleniu pracowników. Dwa nowe pola zawierają także informację o szorstkości i drobnych nierównościach. Zależnie od profilu każde pole ma 192 lub 384 piksele szerokości.

![Dwie osoby w odzieży do pracy w hali](screens/escort-17.jpg)

## Światło, beton i stopnie w 0.16.0

[Porównaj z 0.15.0](compare.html#detail16). Każda para kadrów pochodzi z tego samego profilu i położenia kamery. Beton w Drukarni pokazuje profil Wysoka. Pozostałe trzy pary pokazują Ultra.

| Blacha na stopniach Hali 02 | Wejście do biura na nocnej zmianie |
| --- | --- |
| ![Wzór blachy i krawędzie](screens/steps-16.jpg) | ![Światła schodów biura](screens/night-stairs-16.jpg) |

- Na posadzce [mapa detalu](../src/client/grain.ts) przenosi kolor, szorstkość i dwa składniki kierunku normalnej. Powstaje z lokalnej tekstury betonu. Przy poprzednim układzie kanałów w pełni kryjący obraz dawał zerową składową prostopadłą w shaderze. Efektem była nadmierna ziarnistość nawet przy słabych nierównościach.
- Na Wysokiej i Ultra współrzędne próbek [przyciemnienia zagłębień](../src/client/lighting.ts) odpowiadają środkom pikseli bufora głębokości. Łagodna krzywa w światłach zachowuje szczegóły białej cegły. Na Ultra dodatkowy [filtr](../src/client/nearLight.ts) uśrednia światło rozproszone w powietrzu z uwzględnieniem odległości do powierzchni. Krótkie promienie w kierunku źródła światła dodają cienie w miejscach styku. Ich zasięg jest ograniczony do geometrii widocznej w kadrze.
- [Blacha](../src/client/tread.ts) ma wzór wytłoczony w mapie normalnych, inną szorstkość na wytartych zakończeniach i osobny pas materiału na pionowe ścianki. Źródłem rozmieszczenia [lampek](../src/client/stepLights.ts) i ich lokalnego światła jest ten sam opis schodów. Oświetlenie stopnia oblicza najbliższą świecącą listwę z położenia powierzchni w świecie.

## Nawiew i mur w 0.15.0

[Porównaj Halę 02 z wersją 0.14](compare.html#hall). Cztery pary kadrów powstały w grze na Ultra z tych samych kamer.

| Nawiew za dnia | Nawiew podczas nocnej zmiany |
| --- | --- |
| ![Światło na murze i osłonie wentylatora](screens/extractor-15.jpg) | ![Nawiew w świetle lamp](screens/night-extractor-15.jpg) |

W pięciu wbudowanych mapach na Wysokiej i Ultra [materiał ściany](../src/client/masonry.ts) łączy bieloną cegłę z farbą w kolorze strefy. Przy ładowaniu klient wyprowadza z jasności powierzchni szorstkość i przybliżony kierunek normalnej w rozdzielczości 768 × 512. Przesunięcie wzoru, jego odbicie oraz intensywność koloru zmieniają się między podporami. Niższe profile zachowują dotychczasowe panele.

[Wentylator](../src/client/ventilator.ts) ma osłonę z drutu i sześć obracających się łopatek. Na Ultra dwa paski reagują na grawitację i pulsujący strumień powietrza. [Symulacja](../src/client/air.ts) wykonuje 120 kroków na sekundę z sześcioma korektami długości w każdym kroku. Po wciśnięciu pauzy zatrzymują się paski i wirnik. Przepływ powietrza jest lokalnym efektem wizualnym i dźwiękowym.

## Biuro i przeszklenia w 0.13.0

[Porównaj dzień i noc](compare.html#details). Wybierz zakładkę Biurko, Szkło, Kałuża albo Biuro, a następnie przesuń suwak.

| Biuro mistrza w Drukarni | Szyba mostu podczas deszczu |
| --- | --- |
| ![Biurko z oświetleniem miejscowym](screens/desk-13-night.jpg) | ![Ślad wewnątrz tafli](screens/glass-13-night.jpg) |

[Stanowisko kontroli druku](../src/client/workbench.ts) mieści się na istniejącym blacie. Na Wysokiej i Ultra widać przegubowe ramię lampy, wzornik, arkusze, klawiaturę, filiżankę i liście. Słoje, odciski na olejowanym dębie i lokalne cienie powstają podczas ładowania. Nocą małe źródło światła nad arkuszami ociepla drewno. Na [monitorze](screens/desk-13-day.jpg) numer rundy i odliczanie pochodzą z meczu. Przy aktualizacji obrazu co sekundę program pomija odległe stanowiska. Wykresy i podgląd druku to dekoracja.

[Warstwa pęknięć](../src/client/glazing.ts) na szkle laminowanym mieści się pomiędzy słupkami i poprzecznymi listwami. W jednym wywołaniu rysowania widać do 24 śladów na dwóch wyższych profilach, do 12 na pozostałych. Odbłysk na odpryskach zależy od kierunku patrzenia. Odpryski wirują, odbijają się od podłogi i uruchamiają krótki przestrzenny dźwięk. Pauza zatrzymuje ruch, nowa runda przywraca tafle. Uderzenia pozostawiają lokalny ślad. Szyba dalej blokuje przejście. Po ponownym połączeniu okno może nie mieć wcześniejszych śladów.

## Cień i odbicie postaci

[Przeciągnij suwak w porównywarce](compare.html#light). Cztery pary z Hali 02 pokazują tę samą klatkę z wyłączonymi oraz włączonymi efektami postaci. W obu połowach obrazu działa dotychczasowe oświetlenie hali.

| Odbicie w kałuży po zmroku | Cień na betonie za dnia |
| --- | --- |
| ![Sylwetka w wodzie](screens/night-reflected-on.jpg) | ![Cień nóg w Hali 02](screens/shadow-cast-on.jpg) |

Na Wysokiej i Ultra [cień kontaktowy](../src/client/bodyLight.ts) pochodzi z bieżącego ułożenia kości. Cienie pod butami są ostre, a oddalone od posadzki fragmenty ciała dają szersze, jaśniejsze półcienie. W dzień dochodzi cień od słońca. Nocą [rozkład opraw](../src/shared/fixtures.ts) decyduje o kierunku i rozmyciu. Podest pomiędzy miednicą a lampą może ją przesłonić. To przybliżenie korzysta z głębokości obrazu i siedmiu odcinków. Uwzględnia powierzchnie skierowane do góry.

Na Ultra postacie innych graczy, botów i osób eskortowanych mogą pojawić się w odbiciu hali. Odbicie i cień kontaktowy zdalnej postaci wymagają widoczności jej środka, odległości poniżej 28 m i krótkiego odcinka w dymie. Własne nogi wpływają na cień, a kamera lustrzana pomija gracza, z którego perspektywy oglądamy scenę. Inne efekty, w tym dym, nie są odtwarzane w tej kamerze.

### Luźne wydruki

[Próbne wydruki tuż po lądowaniu](screens/proofs.jpg) reagują na bieg, wślizg i siłę uderzenia o podłoże. Słychać jeden szelest nawet przy poruszeniu kilku kartek naraz. [Symulacja](../src/client/draft.ts) wykonuje 120 kroków na sekundę. Uwzględnia opór powietrza, obrót, kolizje z podłogą i odległość narożnika kartki od maszyn. Mokre kartki przywierają do posadzki. Każda ma stałe zagięcie. Na Wysokiej i Ultra efekt działa na komputerze gracza i reaguje na jego ruch lub na ruch obserwowanej osoby. Pauza zatrzymuje ruch, nowa runda przywraca początkowy rozkład arkuszy.

## Nocna zmiana

![Ciepłe oprawy przy punkcie A i chłodne przejście do biura](screens/night-lamps.jpg)

Na Wysokiej i Ultra światło pada z dwóch rzędów opraw sufitowych. Dla każdej z pięciu scen [program do obliczeń offline](../tools/lightBake.ts) dzieli każdy klosz na trzy powierzchnie. Sprawdza widoczność każdej z nich z punktów siatki, uwzględnia odległość, kierunek świecenia i ciepłą albo chłodną barwę oprawy. W kolejnym przebiegu wyznacza światło odbite od betonu, maszyn i innych elementów. Na końcu zapisuje dane dla trzech kanałów w oddzielnym pliku. Polecenie `npm run bake:light` przelicza obie pory dla map z repozytorium. Samą noc można przeliczyć poleceniem `npm run bake:light -- --night`.

Podczas gry [shader](../src/client/lighting.ts) wyznacza rozproszenie światła w powietrzu i połysk powierzchni. Pozycje i szerokość źródeł odpowiadają geometrii lamp. Słabsze profile zachowują prostsze światło i podświetlone oprawy. Na wszystkich profilach w nocy model postaci ma dodatkowe łagodne światło boczne. Przesłanianie przez dym i elementy sceny pozostaje aktywne.

![Deszcz w oknie mostu](screens/night-yard.jpg)

[Deszcz](../src/client/rain.ts) widać między budynkami od Średniej wzwyż. Wysoka i Ultra dodają krople na szkle. Ich ruch jest związany z płaszczyzną szyby. Nocna panorama pozostaje nieruchoma. Na moście słychać pełniejsze pasmo dźwięku niż na środku hali. Szczegóły opisuje [dokumentacja dźwięku](music.md).

## Woda w wersji 0.9

![Kałuża w Ekspedycji, widok z gry na Ultra](screens/pool.jpg)

[Obrys w metrach](../src/shared/water.ts) zawiera płytsze krawędzie. Na każdej z pięciu wbudowanych map fizyka i grafika korzystają z tej samej funkcji. Ogółem jest 17 miejsc pod pasami świetlików. Można je rozpoznać na każdym profilu. [Wysoka jakość](screens/pool-high.jpg) przybliża odbicie okien pasmem światła. Na Ultra bieżąca kamera daje odbicie hali i widocznych postaci w połowie szerokości i wysokości obrazu. Wykorzystanie gotowego odbicia z betonu pozwala narysować wszystkie kałuże bez kolejnego przebiegu geometrii.

[Ruch fal](../src/client/ripples.ts) zależy od prędkości i odstępu między krokami, ślizgu, siły lądowania oraz kontaktu upuszczonego przedmiotu z podłożem. [Shader](../src/client/wetFloor.ts) wyznacza ruch promienia po nachyleniu tafli i wzmacnia odbicie przy małym kącie patrzenia. Na Średniej i wyższych profilach krople spadają spod dachu, drobiny rozprysku poruszają się po parabolach. To lokalny efekt do 12 wygasających fal, bez pełnej symulacji płynu. W pauzie solo czas efektu stoi.

## Co się zmienia w ruchu

[Prasa](../src/client/press.ts) prowadzi wstęgę między dwoma wałkami. Współrzędna tekstury zależy od długości łuku, dzięki czemu strony przechodzą przez zaokrąglenia w tym samym tempie co przez odcinek prosty. Gracz słyszy trzy cykle podawania w ciągu ośmiu sekund. [Położenie źródeł](../src/client/machinery.ts) zależy od odległości do powierzchni poszczególnych maszyn i obrotu głowy. Grafika i audio mają wspólne tempo, bez synchronizacji każdej klatki z próbką dźwięku.

Na Wysokiej i Ultra obudowy, [skrzynie](../src/client/freight.ts) i [ślady na posadzce](../src/client/concrete.ts) mają zróżnicowane wykończenie. Ta sama funkcja rysuje ślady w kolorze i w mapie szorstkości. Na Ultra blisko kamery widać [włókna papieru](../src/client/fibres.ts), gdy przechodzą przez promień światła. Poruszają się w przestrzeni hali. Wygaszenie w dymie dotyczy linii widzenia od kamery do drobiny.

## Jak odtworzyć światło odbite

[Generator](../tools/lightBake.ts) śledzi 192 kierunki na punkt objętości i 96 kierunków w drugim przebiegu. Uwzględnia otwory w dachu, okna, lampy, światło słoneczne na bryłach i ich przybliżony kolor. Trzy zestawy czterech współczynników opisują średnią energię oraz zmianę wzdłuż osi dla każdego kanału RGB. Shader odczytuje je względem położenia i kierunku normalnej, również na ruchomych obiektach. To przybliżenie dla stałego oświetlenia. Ruchome obiekty nie zmieniają zapisanych odbić rozproszonych.

Po edycji wbudowanych map uruchom `npm run bake:light` przed `npm run build`. Można przeliczyć pojedynczą mapę przez `npm run bake:light -- drukarnia`. [Klucz pliku](../src/shared/probes.ts) zależy od geometrii i przypisania materiałów. Po zmianie samego algorytmu obliczeń zwiększ w nim numer wersji. Pliki w `public/light` są częścią wydania. Gracz pobiera lokalnie tylko dane wybranej mapy na dwóch wyższych profilach. Plik pełnej Drukarni ma 581 664 B. Brak lub błąd danych zachowuje działanie uproszczonego oświetlenia. Importowane poziomy GLB mają własne materiały i oświetlenie.

## Kadry porównawcze

| Hala 02 | Linia offsetowa |
| --- | --- |
| ![Świetliki i odbicia na betonie](screens/hall-08.jpg) | ![Prasy i ładunki](screens/factory-08.jpg) |
| **Biuro na antresoli** | **Widok z mostu** |
| ![Przeszklone biuro i stanowisko mistrza](screens/office-08.jpg) | ![Tło i konstrukcja za szybą](screens/district.jpg) |
| **Łącznik** | **Dym** |
| ![Widok przez most do drugiej hali](screens/bridge.jpg) | ![Oświetlenie chmury](screens/smoke.jpg) |

Kadry powyżej odtwarza `npm run test:visual` po `npm run build`. Test ustawia kamerę, postacie i efekty oraz ukrywa interfejs. [Zrzut z rozgrywki z interfejsem](screens/match.jpg) pochodzi z `npm run test:office`. Ujęcia testowe mają 1366 × 768 pikseli po wyświetleniu. Migawki nie mierzą płynności. [Oddzielny raport](testing.md) opisuje testy czasów klatek.

## Co wylicza silnik

- [Scenografia](../src/client/art.ts) powstaje z danych kolizji poziomu. Klatki schodowe, prasy drukarskie, belki, ładunki, okna i oprawy są geometrią 3D. Scalone siatki współdzielą [materiały PBR](../src/client/factory.ts). Beton ma niezależne warstwy oznaczeń, koloru, detalu, chropowatości i normalnych.
- [Oświetlenie](../src/client/lighting.ts) na Wysokiej i Ultra odtwarza pozycję z głębi kamery. Rzutuje światło przez model podziałów świetlików i górnych okien. Wykorzystuje mapę cieni, okluzję w przestrzeni ekranu i [trójwymiarową siatkę](../src/client/irradiance.ts) uproszczonego oświetlenia pośredniego co około 33 cm. Matryca opisuje bliskość brył, przesłonięcie podestami oraz ciepłe i chłodne światło. Oświetlenie rozproszone w powietrzu i poświatę silnik liczy w połowie szerokości i wysokości, a następnie łączy z pełnym obrazem. Ultra zwiększa liczbę próbek i sprawdza cienie również wzdłuż promienia. Wymagana jest obsługa renderowania do tekstury zmiennoprzecinkowej.
- Ultra dodaje rozmyte odbicie na betonowej posadzce z osobnej kamery lustrzanej. Lista odbijanych obiektów obejmuje stałe elementy hali i wybrane postacie. Drugi plan za mostem jest panoramą na dwóch płaszczyznach. Rury i belki przed panoramą zapewniają przesunięcie perspektywy.
- [Dym](../src/client/cloud.ts) na dwóch wyższych profilach całkuje gęstość i barwę wzdłuż promieni przez ruchome pole szumu 3D. Rdzeń ma promień trzech metrów, a serwer i klient wciąż używają tej samej reguły widoczności. Zewnętrzna warstwa jest dekoracyjna.
- [Arkusze próbne](../src/client/paper.ts) reagują lokalnie na ruch obserwowanej postaci. [Drobiny](../src/client/fragments.ts) sprawdzają cały odcinek ruchu względem brył mapy. Efekty środowiskowe nie zmieniają wyniku meczu, pozycji graczy ani tras botów.

### Ograniczenia

Wirtualne otwory w ścianach i dachu przybliżają układ okien w głównych halach. Blisko łączników i przy końcach ścian różnice podziałów mogą być widoczne. Na mapie GLB pozostają efekty ekranowe bez projekcji okien Drukarni. Atlas i odbicia upraszczają strukturę materiałów. Symulacja nie obejmuje niszczenia hali, ruchomych odłamków jako przeszkód ani fizyki odzieży. [Postacie](characters.md) używają własnej siatki i animacji proceduralnych.

## Ekran główny

[Ilustracja](../public/arena.webp) powstała we wbudowanym narzędziu imagegen. Konwersja do WebP służy wyłącznie kompresji na potrzeby wydania.

### Prompt

Use case: stylized-concept. A single finished high-budget realistic 3D FPS game key art wallpaper, widescreen 16:9 landscape edge-to-edge for a tactical game's main menu. Absolutely NO text, no typography, no UI. Original fictional professional adult male arena competitor, looming large close-up from waist to top of his head on the RIGHT side only. Top of helmet at 10% down, center of his head at 72% across, shoulders filling most of right half, crop torso at bottom. Dynamic three quarter profile facing and looking left with deliberate focused expression. Dark graphite tactical helmet with convincing layered panels and side ear protection, matte charcoal textured cloth covering nose and mouth, large wraparound vivid orange mirrored protective goggles reflecting the warehouse windows, charcoal gray fabric and weathered textile body armor with exquisite detailed straps and pouches, subtle bright orange double diagonal slash markings on shoulder and single burnt orange cloth armband. Both gloved hands holding an original fictional angular graphite arena blaster diagonally across his chest, pointing low toward the bottom left, easy to read silhouette, some orange accents, crisp sharp material realism. No real brands or emblems. Strong rimlight around head and shoulder. Behind him is a cavernous moody industrial printing factory with bright, hazy warm sunlight streaming through a tall gridded window high behind his helmet, silhouetted steel roof trusses, a few hanging cables, factory railings, distant cool grey concrete industrial walls and atmospheric dusty air. Far right hints of peeling orange-striped paint and sunlit concrete. Cinematic cool desaturated slate grays with warm amber orange highlights, beautiful tonal range, realistic photographic lens, soft bokeh, rich blacks, subtle film grain and sparse glowing orange dust flecks near bottom. LEFT 42% of artwork must be a dark charcoal mostly empty part of the factory with only very soft atmospheric hints of columns and beams in shadow. Seamless natural transition from dark left side into luminous center right atmosphere behind character. One single composition. No borders, no lettering or numbers, no text or logos, no HUD, no other characters, no sci-fi neon or cartoons, no flames.

## Miniatura mapy

[Miniatura](../public/hall.webp) wygenerowana jako ilustracja koncepcyjna w tym samym narzędziu.

A 16:9 horizontal industrial arena map thumbnail, original realistic game environment art for a Polish tactical arena game. Wide symmetrical establishing view from modest height down the central aisle inside an old cavernous European print works, warm sunset rays through large dusty gridded clerestory windows upper right, atmospheric light, industrial steel roof trusses, a few dark overhead hanging lamps, a big steel grey roller shutter on the far white concrete factory wall with burnt orange paint stripe on lower part and bold large weathered painted white marking "01". Dark low teal industrial printing press on the middle floor, stacked wooden shipping cases in clusters as cover on the left and right, dark metal mezzanine platform on right with amber yellow railings, worn smooth concrete floor and strong cream window light shafts. Muted charcoal and warm orange palette. Sharp, very legible and composed like an AAA game environment level preview. Empty arena, no characters, no weapons, no interface, no lettering other than 01, no border.

## Materiały hali

[Atlas czterech powierzchni](../public/surfaces.webp) wygenerowany w tym samym narzędziu. Silnik wybiera ćwiartki dla drewna, emalii, betonu i stali. Powierzchnie mają kolor bazowy i oświetlenie kierunkowe.

A 1:1 square physically realistic game-art base-color texture atlas with exactly 4 seamless, equal-size panels, 2 columns x 2 rows, absolutely no margin, no padding, no gaps. Each material fills its quarter right up to horizontal and vertical midlines, edge to edge. Entire image is color texture data. Orthographic perfectly straight front-facing closeup surfaces, no perspective, no shadows, flat diffuse even lighting. TOP LEFT quadrant: aged warm tan plywood crate boards with subtle grain vertical lines, boards, small nail heads, oil dirt and age scratches, not too dark. TOP RIGHT quadrant: dark muted petrol teal blue-green painted industrial machinery panels, realistic dirty chips, metal scrape streaks and corrosion around edges, one subtle panel seam, small bolts. BOTTOM LEFT quadrant: unfinished mottled light warm gray dirty industrial concrete with pores, some weather streaks, small recessed tie pin holes and subtle cracks. BOTTOM RIGHT quadrant: weathered cold mid-gray brushed steel metallic scratched industrial sheet metal, thin oil streaks and dust, a few small chips of paint, no distinct seams. Photogrammetric texture quality suitable for a 3D game, not a photograph of objects. No words no labels no text no symbols no frames.


## Tekstury w 0.6.0

Cztery oryginalne obrazy powstały we wbudowanym narzędziu imagegen. Konwersję do lokalnego WebP wykonano przez `cwebp -q 91 -m 5`. Ich użycie w grze nie wymaga internetu. Poniżej końcowe prompty produkcyjne.

### [slab](../public/materials/slab.webp)

Use case: photorealistic-natural. Produce a square 1:1, highly resolved seamless tileable albedo texture for a physically based 3D game, top down orthographic scan of a 5 by 5 meter patch of old polished industrial factory concrete floor, edge to edge. Warm medium gray weathered aggregate, small pale chipped flecks and very fine pebbles in trowelled smooth surface, hairline fissures, a few dark faded forklift rubber scuffs, subtle semicircular polishing strokes, tiny visible wear and patina, imperfect tonal variations, delustered glossy spots. Bright even unlit daylight, no baked shadows, no highlights, no directional gradient. Uniform medium value across tile, no central object, flat monolithic slab, NO grid, tile seams, grout, markings, lines of paint, articles, frames, words or ambient objects. Extremely tactile, clean detailed PBR material scan, real photography.

### [district](../public/materials/district.webp)

Use case: photorealistic-natural. Wide 2:1 architectural background photograph for a 3D game, authentic view across an industrial district in Lodz in Poland, taken from a position 5 metres above ground on the first floor of a factory, camera level with horizon, looking outwards in open air. Beautiful natural low late-afternoon amber light from upper right hitting a weathered red brick printworks building, large glazed workshop windows, weathered zinc ventilation stacks, tall slender brick chimney on the left third, telephone wires, a few poplar trees, cranes and layered rooftops in the hazy blue distance. Some sunlit dust hanging in the air. Muted pastel blue sky with scattered fluffy clouds on top 40 percent, buildings occupy lower part, receding roads. Horizon around mid frame. Distant buildings start 45m away. Photojournalism, full frame 26 mm lens, straight verticals, sharp texture detail and photographic depth. There is NO foreground window, edge, glass, reflection, roof parapet, fence, dashboard, interior or frame. No people, text, watermarks or logos. An original non-identifiable urban setting.

### [mill](../public/materials/mill.webp)

Use case: photorealistic-natural. A single square 1:1 high resolution PBR game texture atlas for industrial architecture divided into EXACTLY FOUR equal square quadrants, each an impeccably detailed real straight-on photographic albedo material scan that fills its quarter, no gaps, no margins. TOP LEFT: worn near-white lime-washed concrete cast wall with little pores, subtle vertical tannin water marks and fine cracks, peeling patches revealing gray underneath, no horizontal stripe. TOP RIGHT: square of dirty pale blue-gray frosted factory glass, bright translucent skylight, realistic darkened grime along outer four edges, condensation drips from top, smudged cloudy and scratched glass, NO grid, NO frame or panes, NO visible landscape. BOTTOM LEFT: older industrial electrical service cabinet, very detailed inset painted petrol green sheet steel door, slim dark edge reveals, two horizontal ventilation grilles below, little chrome latch, panel fasteners, hinge tabs, chipped yellow black caution sticker in corner and rusty edges, absolutely flat front and zero perspective. BOTTOM RIGHT: worn galvanized corrugated steel wall sheet, vertical shallow ribs, bolts in horizontal rows, irregular patina and dark brown stains where rust streaks down from the screws. All four orthogonal scans in flat even diffuse lighting, perfectly square, no specular, zero perspective. No captions or writing, no logos, no labels with text, no humans. 2x2 material atlas, uncompromising realism, maximum resolution.

### [freight](../public/materials/freight.webp)

Use case: photorealistic-natural. Build a single 1:1 square game texture atlas for a big realistic industrial printing house, divided into four equal squares exactly. Every quadrant full bleed with no gutters. All four are orthogonal flat front-on photographic scans of actual physical materials. Absolutely no perspective, no shadows or gradients of light, neutral diffuse light, no dramatic light, no logos or real brand names. TOP LEFT covers the face of a compact shipping pallet full of 3 rows of small brown corrugated cardboard cartons beneath taut distressed translucent shrink film: worn corners, amber packing tape, little white rectangular barcode labels on a few boxes, green vertical nylon straps, creased cling film. No pallet wood, full frame cartons edge to edge. TOP RIGHT covers flat kraft paper off-white protective wrapping for a 2 meter high roll of newsprint in a warehouse. A texture of the WRAPPING only, near-ivory paper with two thin horizontal indigo printing lines near bottom, some handling scuffs, subtle creases, speckles and a small shipping label at right. No illustration of a roll. BOTTOM LEFT: rich weathered closeup of a huge wooden shipping crate side, boards of rough sanded chestnut timber with dark worn raised rim of wood and diagonal brace slats, galvanized inset fasteners and dark steel corner reinforcements, faint black upward arrows logistics stamp. BOTTOM RIGHT: detailed distressed petrol blue metal access panel on an expensive ancient industrial printing press, rich weathered metal textures, chrome dials, analog pressure gauge upper left, four small ivory pushbuttons, three dusty illuminated red indicator lights, narrow horizontal vents, patina around edge with worn paint, exposed screws, colored tiny industrial decals. No people, no large lettering. Square 2x2 material atlas, fills the canvas exactly. Real photography.


## Tekstury w 0.7.0

### [Strój i ślady zużycia](../public/materials/wardrobe.webp)

Źródło powstało w imagegen dla Browser Strike. Wersję WebP spakowano poleceniem `cwebp -q 91 -m 5`. Cztery pola atlasu służą do przygotowania powierzchni modeli 3D. Poniżej prompt produkcyjny.

Use case: photorealistic-natural. A single square 1:1 seamless texture atlas, exactly four equal square panels in two columns and two rows with no gaps, lines or borders between them. Edge to edge flat straight-on orthographic top-down high-resolution material scans in grayscale for the surfaces of an original game character. Each swatch is of a 32 cm wide continuous piece of material. All of them are MEDIUM gray to allow tinting. TOP LEFT: worn cotton ripstop utility jacket textile, high detail visible cotton threads in fine woven crosshatch, organic diagonal shallow natural fabric wrinkles and puckering, worn crests, a few fine fibers visible, faint dust, subtle quilting, no seams or pockets. TOP RIGHT: dark gray pebbled leather on work gloves, distinct fine organic grain pores and natural irregular wrinkles, dry worn patches, faint traces of abrasion. BOTTOM LEFT: distressed gray powder coated alloy metal with rubbed soft edges, scattered thin shallow scratches worn in many directions and fine dust, underlying metal exposed here and there, no large defects or lines. BOTTOM RIGHT: padded heavy nylon pack cloth with two precise parallel stitched seam lines running vertically in the middle, heavy visible dense basket-weave and sewn thread details, subtle natural undulation and dust. Even uniform soft diffuse lighting. No lettering, no logos, no trim, no people, no props, no collage strokes, no blank edges. Flat grayscale PBR material study, exquisitely sharp and tactile, naturally irregular.

### [Nocna panorama dzielnicy](../public/materials/district-night.webp)

Oryginalny plik district.webp posłużył jako obraz odniesienia do edycji w imagegen. Zachowano architekturę i położenie kamery. Kompresję do WebP wykonano przez `cwebp -q 91 -m 5`. Treść polecenia skierowanego do narzędzia poniżej.

Use case: photorealistic-natural, image edit, panoramic game background. Replace only the time of day and weather in the reference image with a cinematic, rainy industrial NIGHT scene, late night roughly 22:30. Preserve exactly the current perspective, 2:1 crop, skyline silhouette, brick architecture of the Polish printworks, cranes, tall chimney stack, electrical wires, roof vents and poplars in the same positions. Photographic, grounded, realistic available light. Dramatic midnight ink-blue overcast sky with layered moody clouds and soft cool city glow at the horizon, no sun. Visible warm tungsten and amber light from scattered workshop windows on both sides, a few cold white lit windows, tiny white and warm lights of the city and a few small red dots on distant cranes. Cool blue pavement after a shower, bright amber streetlights reflected realistically in scattered puddles, some light mist in the distance catching lights, sheen of water on tin roofs and brickwork. Dark but retain textured detail, like a crisp well-exposed night photograph shot on a professional camera at ISO 640. Clean view across the courtyard. No foreground window, droplets on camera, glass, borders, interior, people, letters, logos, text, watermarks or neon signs. Same number and shape of buildings.

### [Bielony mur](../public/materials/limewash.webp)

Wygenerowano w imagegen dla Browser Strike, 1536 × 1024, 679 646 bajtów po kompresji przez `cwebp -q 91 -m 5`. Do przygotowania tekstury użyto następującego opisu.

Use case: Original photorealistic natural material for a high-end real-time 3D game. Create a landscape 3:2 straight-on PBR diffuse albedo texture of ONE flat old plastered brick wall from a Central European industrial printing works. No scene, no perspective, orthographic tangent view perpendicular to the wall. The wall fills the entire image to all edges, cropped flush to the masonry. Scale exactly 4.5 meters wide x 3 meters high, about 17–19 bricks across by 34–37 courses high, horizontal running bond. Fine, realistic detail of 1940s masonry, worn warm light gray ivory limewash paint, long ago brush painted over bricks, mortar lines still evident. Realistic imperfect small flakes of white paint, hairline cracks, patinated dirt at mortar seams, revealing muted red to umber natural brick across 12 percent of the surface, more frequent in a few irregular palm-sized patches closer to the bottom. Rough acid-etched texture, subtle variance from one individual brick to the next. Neutral exposed diffuse scan in completely flat soft light, no cast shadows, no highlights, no vignette or gradient, evenly lit edges. High resolution microscopic texture, crisp optically clean but never oversharpened. Suitable for seamless horizontal tiling, uninterrupted the whole width. There is NO FLOOR or ceiling, no corner, no visible margins, no doors, windows, columns, pipes, cables, decals, typography, graffiti, watermark or UI. Just the aged pale masonry material edge-to-edge.

### [Skóra załogi](../public/materials/staff.webp)

W imagegen powstał oryginalny atlas dwóch fikcyjnych, dorosłych postaci. Plik 1536 × 1024 po kompresji przez `cwebp -q 92 -m 5` ma 374 860 bajtów. Treść polecenia znajduje się poniżej.

Generate an original 3D character texture source atlas, a landscape 3:2 image divided into two exact equal vertical halves with NO seam or lines or margins or type. Two entirely invented civilian adult printing-plant technicians, one full frontal head per half, centered at 25% and 75% of image width. Pure facial skin albedo references for building two fully articulated realistic game heads. Straight-on, flat, photographic cross-polarized dermatology scan, long lens orthographic, uniform ambient frontal diffuse lighting across the face. Both men look exactly at camera with lips lightly together, natural slightly concerned, attentive, relaxed expressions, eyes open. Their heads are perfectly vertical and exactly the same scale, chin near 95% height, cropped exactly at the top of hair, ears fully seen on either side, no shoulders in frame. Head on the LEFT belongs to a 44-year-old with pale warm weathered Polish complexion, a narrow prominent nose, cool grey-blue eyes, brown brows, very short dark blond buzz cut, short scruffy sandy brown four-day stubble with some grey. Head on the RIGHT belongs to a different 34-year-old worker with deep olive brown skin, warm dark brown eyes, broader nose and jaw, dark natural full brows, very short dark hair, short dark cropped neat beard with moustache framing the mouth. Very natural adult male skin detail, pores, asymmetry, fine lines, a few freckles, subtle blemishes, dark circles, believable everyday working people. Neutral mid-grey background. No text, no spectacles, no hats, no accessories, no logos, no frame, no strong highlights or dramatic lighting, no stylization, no beauty retouching, no motion blur, no props, no famous people.
