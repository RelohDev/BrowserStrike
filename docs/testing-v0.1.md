# Architektura i testy wersji 0.1

## Kod

| Obszar | Odpowiedzialność |
|---|---|
| [Klient](../src/client/main.ts) | Klawiatura i mysz, menu, ustawienia lokalne, uruchomienie dźwięku po geście gracza |
| [Renderowanie](../src/client/render.ts) | Babylon.js, WebGL 2, proceduralne modele, animacja, lokalne efekty, zewnętrzna statyczna scena GLB |
| [Worker](../src/client/net.worker.ts) | WebSocket, dekodowanie MessagePack, kolejka wejść, przewidywanie, interpolacja, powrót po rozłączeniu |
| [Ruch](../src/shared/motion.ts) | Kontroler kapsuły Rapier WASM współdzielony przez klienta i serwer. Postacie nie wypychają się wzajemnie |
| [Reguły](../src/shared/rules.ts) i [mecz](../src/server/match.ts) | Symulacja 60 Hz niezależna od liczby klatek. Serwer przyznaje punkty, rozstrzyga trafienia, zakupy i misje |
| [Serwer](../src/server/index.ts) | Node.js 26, pokoje solo, jeden mecz LAN, limit miejsc, sesje i stan co drugi krok, czyli 30 Hz |
| [Boty](../src/server/bot.ts) | Obserwacja 10 razy na sekundę, pole widzenia, ściany, dym, pamięć, przybliżony słuch, opóźnienie reakcji i błąd sterowania |
| [Nawigacja](../src/server/navigation.ts) | Graf dla Hali 01. Recast dla Drukarni i mapy prywatnej z grafem awaryjnym |

Lokalnie natychmiast reagują widok, model i dźwięk. Znacznik trafienia oraz zmiana zdrowia wymagają zdarzenia serwera. Klient przechowuje wejścia od ostatniego potwierdzenia, przelicza je od pozycji serwera i wygładza małe korekty poniżej 18 cm. Wyświetlany stan innych graczy jest opóźniony o ok. trzy kroki. Serwer może cofnąć ich pozy najwyżej o sześć kroków, czyli 100 ms. Kolizje poziomu są statyczne.

Każdy klient dostaje stan uczestników. To model zaufanej grupy LAN. Zakres wersji nie obejmuje ochrony publicznych rozgrywek przed modyfikowanym klientem. Ustawienia jakości ograniczają liczbę renderowanych pikseli, przy zachowaniu tych samych postaci, przesłon, promienia dymu i logiki.

## Odtworzenie testów

Najpierw `npm ci` i `npm run build`. Testy Playwright wymagają jednorazowego przygotowania Chromium przez `npx playwright install chromium`. Testy grafiki i interfejsu korzystają z `npm start` w drugim terminalu. Uruchamiaj testy sieciowe na egzemplarzu do testów, aby rozgrywka innych osób nie zmieniała wyniku.

| Polecenie | Zakres |
|---|---|
| `npm run check` | TypeScript w trybie ścisłym |
| `npm test` | Ruch, powtarzalność, błąd widoczności bota, rundy, cele, zakupy, interakcje i nawigacja |
| `npm run validate` | Poziomy i próbny import GLB wraz z nawigacją |
| `npm run test:map` | Uruchomienie próbnego pokoju w izolowanym serwerze i Chromium |
| `npm run test:net` | 12 oddzielnych WebSocketów, potwierdzenia wejścia, nicki, pełny mecz, ponowne dołączenie i odrzucenie obcego origin |
| `npm run test:e2e -- --gpu` | Chromium, własny profil, punkt bota i gracza, pauza, Tab, zakupy w 6 na 6, luneta oraz dwa konteksty meczu LAN |
| `npm run test:graphics -- --gpu` | 5 s rozgrzewki i 90 s pomiaru na GPU. Dla 900p lub 1080p ustaw `ARENA_QUALITY=1` lub `2` |
| `npm run bench -- 1800` | Po 108 000 kroków przy trzech proporcjach wejść skryptowych i botów, kodowanie pakietów bez wysyłki |
| `docker compose --env-file .env.example build game`, potem `npm run test:lan` | Budowa oraz prywatny test dwóch jednorazowych kontenerów. Wymaga też obrazu `caddy:2-alpine`. Sprawdza certyfikat, logowanie i WSS bez publikacji portów |
| `npm run format` i `npm run credits` | Formatowanie kodu, aktualizacja licencji z zainstalowanych zależności |

Bez `--gpu` testy przeglądarkowe dopuszczają SwiftShader. Ich wyniki nie potwierdzają wydajności karty graficznej. Rapier 0.19.3 przy inicjalizacji zgłasza ostrzeżenie o przestarzałych parametrach wewnętrznego ładowania WASM. Testy ruchu i start klienta przechodzą.

## Pomiary 14 grudnia 2026

**Komputer** — Apple M1, 16 GB pamięci, macOS, Node.js 26.9.0. Chromium przez Playwright 1.58.2 w trybie bezokienkowym. Wyniki są lokalne. Należy powtórzyć je na docelowych stacjach biurowych.

**Grafika** — z menu głównego wybierz **Diagnostyka → Test grafiki**. Próba stosuje wybrany limit rozdzielczości, bez ogranicznika FPS z gry. Trzy razy odtwarza sekwencję obejmującą 11 animowanych postaci, widok pierwszoosobowy, efekty, dym i szybkie obroty. Nie obciąża serwera, fizyki, dźwięku ani pełnego HUD. Zmiana rozmiaru okna, ukrycie karty lub Esc przerywa pomiar. Wynik można zapisać lokalnie do JSON.

| Renderer i rozdzielczość wewnętrzna | Średnia | 1% low | p95 / p99 czasu klatki | Spadki poniżej 30 FPS | Najdłuższy |
|---|---:|---:|---:|---:|---:|
| Apple M1 przez Metal, 1280 × 720, widok 1920 × 1080 | 60,0 | 53,6 | 18,4 / 18,6 ms | 0 | 0 ms |
| SwiftShader, 1024 × 640, wcześniejszy wariant sceny | 20,5 | 6,6 | 83,3 / 116,7 ms | 334 | 5067 ms |

Końcowy wariant na GPU osiągnął maksymalnie 82 wywołania rysowania i 80 232 trójkąty. 1% low to 1000 podzielone przez średni czas najwolniejszego 1% klatek w milisekundach. Spadek oznacza ciąg klatek przekraczających 33,33 ms z tolerancją 0,25 ms dla kwantyzacji czasu. Nakładka meczu oblicza statystyki z ostatnich 3600 próbek aktywnej gry. Eksport zawiera maksymalnie 36 000 próbek.

**Serwer** — wyniki przyspieszonej symulacji 30 minut na wariant. Przerwy między rundami są skrócone. Pomiary obejmują obliczenia gry, zachowania botów, nawigację oraz kodowanie. Mb/s to oszacowanie wychodzących danych gry przed nagłówkami WebSocket, TLS i TCP.

| Wejścia skryptowe + boty | p95 kroku | p99 kroku | Kroki powyżej 16,67 ms | Mb/s |
|---|---:|---:|---:|---:|
| 12 + 0 | 0,281 ms | 0,492 ms | 1 | 4,74 |
| 6 + 6 | 0,206 ms | 0,337 ms | 0 | 2,56 |
| 1 + 11 | 0,230 ms | 0,386 ms | 0 | 0,45 |

Próg testu serwera to p95 do 5 ms, p99 do 8 ms, poniżej 0,1% przekroczeń i brak dwóch kolejnych opóźnionych kroków. Wszystkie trzy konfiguracje przeszły. Oddzielny test z 12 gniazdami działał po pętli lokalnej. Liczby nie zastępują półgodzinnego meczu po fizycznej sieci.

**Logika** — 15 testów przeszło. Aktywny bot zdobył punkt w 100 ze 100 rund z nieruchomym przeciwnikiem. Test sprawdza skuteczność działania AI, a o balansie trudności powinni wypowiedzieć się gracze. Wszystkie 120 losowanych tras zakończyło się dojściem. Sprawdzono 1000 par obserwacji za ścianą i zachowanie po utracie kontaktu. Próbny GLB dotarł do przeglądarki i rozpoczął się pojedynek. Test HTTPS przez Caddy objął odmowę przy złym haśle, poprawną sesję i wejście do gry przez WSS.

## Co zweryfikować u graczy

- Wykonaj trzy próby na docelowym komputerze przy 720p i 1080p. Rozdziel pierwsze wejście i rozgrzany cache. Zapisz czas od kliknięcia do sterowania, renderer i rozdzielczość, potem wykonaj pełny mecz z 11 botami i przynajmniej 30-minutową próbę ciągłą. Przyjmij dla profilu podstawowego p95 do 33,3 ms, p99 do 40 ms, 1% low co najmniej 30 FPS i zero spadków dłuższych niż 100 ms.
- Sprawdź prawdziwą blokadę kursora, czułość, skróty z Ctrl, dźwięk i odzyskanie fokusu w okienkowym Chrome i Edge. W automatyzacji bez okna blokada kursora była niedostępna. Test skorzystał z trybu awaryjnego.
- Rozegraj mecze po dwóch fizycznych komputerach i na rzeczywistym Ubuntu z planowaną podsiecią. Sprawdź wyniki, zachowanie po utracie łączności i przejście stron. Porównaj wejścia przy 30 i 60 FPS. Testy w kodzie weryfikują stały krok i reguły, odczucia graczy wymagają osobnej oceny.
- Strefy trafienia są uproszczone. Obrys diagnostyczny pokazuje granice postaci, a serwer wyróżnia trzy strefy. Opis chybienia to wskazówka wynikająca z rozrzutu i odległości do przeszkody. Kolejnym krokiem jest wyświetlenie równocześnie pozy historycznej i faktycznego promienia.
- Kolejny etap graficzny to jeden dopracowany fragment Drukarni, lepsze materiały PBR, dłonie, reakcje postaci, dźwięk i ponowne pomiary. Własny skan wymaga sprawdzenia z prawdziwym modelem. Nie wykonano publicznego wdrożenia.

## Dokumentacja techniczna

[Kontroler ruchu Rapier](https://rapier.rs/docs/user_guides/javascript/character_controller/), [optymalizacja sceny Babylon.js](https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene/), [Recast Navigation](https://github.com/recastnavigation/recastnavigation) i [WebSocket](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket).
