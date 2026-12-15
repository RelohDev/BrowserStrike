# Night Shift

Autorski utwór instrumentalny Browser Strike. Elektronika filmowa i rytm pras drukarskich, 94 BPM, 4/4, 48 taktów i 2 minuty 2,553 sekundy dźwięku. Główny motyw wyłania się z dronu maszyn, przechodzi w puls basu i metalową perkusję, a po rozwinięciu wraca do hali. Wybrzmienia i opóźnienia przechodzą przez granicę pętli.

Muzyka oraz efekty gry są oryginalnymi zasobami projektu. Partytura i synteza nie używają cudzych sampli, nagrań ani usług. Plik [Night Shift](../public/audio/night-shift.opus) jest dostarczany lokalnie jako stereo Opus 96 kb/s. Koszt produkcji zasobów wyniósł 0 zł.

Utwór odtwarza się w menu po pierwszej interakcji. Przy wejściu do meczu wycisza się w 800 ms. Powrót do menu wznawia go od miejsca zatrzymania. Sygnały wyposażenia i kroków mają zmienne barwy. HRTF określa kierunek źródeł, geometria mapy tłumi przesłonięte dźwięki, a wymiary pomieszczeń sterują proporcjami krótkiego i długiego pogłosu. Częstotliwości szybciej zanikają w biurach i pomieszczeniach z drewnianą podłogą.

Źródło utworu znajduje się w [tools/night-shift.ts](../tools/night-shift.ts), a synteza efektów w [src/client/audio-palette.ts](../src/client/audio-palette.ts). Aby ponownie wygenerować plik, uruchom `node tools/night-shift.ts` w katalogu projektu. Ta czynność wymaga Node 26 i FFmpeg z enkoderem `libopus`. Gra używa gotowego pliku i Web Audio.

Pomiar zdekodowanego pliku w FFmpeg dał −14,3 LUFS, zakres dynamiki 7,5 LU i szczyt rzeczywisty −2,6 dBTP.

## Nocne otoczenie

[Szum dachu](../src/client/roof.ts) powstaje w grze z dwóch niezależnych kanałów. Każdy zawiera filtrowany szum wiatru i krótkie uderzenia o różnej częstotliwości. Pętla trwa 6,7 s. Przy podchodzeniu do okien mostu rośnie głośność i częstotliwość odcięcia filtra. Na parterze słychać cichsze, bardziej stłumione krople. Poziom deszczu i maszyn reguluje suwak otoczenia. Powrót do menu wygasza oba źródła.

## Nawiew w hali

Na Wysokiej i Ultra słychać [osiem sekund szumu i pracy silnika](../src/client/air.ts) zapętlonych w pamięci. Przy 13 obrotach na pętlę sześć łopatek moduluje szum z częstotliwością 9,75 Hz. Odległość do 14 m, kierunek patrzenia i przesłonięcie przez ściany albo przeszkody wpływają na głośność i panoramę. Dźwięk powstaje w Web Audio z własnych sygnałów.
