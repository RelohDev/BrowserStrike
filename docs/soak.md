# Próba ciągła Drukarni

Próba z 14 grudnia 2026 r. obejmuje 12 minut ciągłej sesji 6 na 6 w trybie misji. Tymczasowy serwer nasłuchiwał wyłącznie na `127.0.0.1`. Jeden klient Node.js łączył się przez WebSocket i wysyłał sterowanie przez protokół gry. Pozostałe 11 miejsc zajmowały boty serwera. Klient uruchomił mecz, kupował wyposażenie, poruszał się i strzelał, a po zakończeniu meczu wysyłał polecenie rewanżu. Zegar rund biegł w rzeczywistym tempie. Środowisko testowe to Apple M1, 16 GB RAM, macOS 27.0.1 i Node.js 26.9.0. Próba dotyczy serwera i protokołu, a pomiary renderowania są w osobnym raporcie.

Test zlicza ramki stanu, zdarzenia i wyniki rund, sprawdza skład 1 + 11 w każdej ramce oraz mierzy tempo kroków podczas aktywnej gry. RTT pochodzi z komunikatów `ping` i `pong` protokołu na tym samym komputerze. RSS to pamięć rezydentna procesu serwera, próbkowana co 15 sekund przez `ps`.

Odtworzenie próby wymaga `node tests/soak.ts 12`. [Kod próby](../tests/soak.ts)

## Wyniki

Próba zakończyła się z kodem 0 o 21:56:17 UTC. Połączenie pozostało otwarte przez całą sesję. Pierwszy mecz zakończył się wynikiem 3:3 po 346 sekundach, a drugi wynikiem 1:4 po 616 sekundach. Po obu meczach klient wysłał polecenie rewanżu i odebrał stan pierwszej rundy z wynikiem 0:0. W trzecim meczu zakończyły się jeszcze dwie rundy.

| Pomiar                                                      |                     Wynik |
| ----------------------------------------------------------- | ------------------------: |
| Czas sesji                                                  |                 720,004 s |
| Aktywna faza gry w odebranych stanach                       |                  509,54 s |
| Zakończone mecze / rundy                                    |                    2 / 13 |
| Zakończenia przez eliminację / aktywowany cel / rozbrojenie |                 6 / 6 / 1 |
| Ramki stanu / zdarzenia                                     |           21 604 / 10 424 |
| Średnie tempo kroków w aktywnej fazie                       |            60,00 kroków/s |
| Średnie tempo ramek stanu                                   |             30,01 ramek/s |
| Najdłuższy odstęp między ramkami stanu                      |                 155,58 ms |
| Odpowiedzi `pong` / wysłane `ping`                          |                 239 / 239 |
| RTT p50 / p95 / maksimum                                    |     0,46 / 1,02 / 3,99 ms |
| Ostatnie potwierdzone / wysłane wejście                     |               9117 / 9117 |
| RSS przy starcie / zakres późniejszych próbek               | 166,7 MiB / 50,8–85,5 MiB |

Serwer wypisał przy starcie ostrzeżenie o przestarzałych parametrach inicjalizacji Rapier. Próba nie wykazała przerwania połączenia, zatrzymania symulacji ani zmiany obsady.
