# Prywatna gra w LAN

Na Ubuntu Server skorzystaj z [instrukcji instalacji wydania](../INSTALL.md). Opis poniżej zakłada, że bieżący użytkownik ma dostęp do polecenia `docker` bez `sudo`.

Zespół może grać na Macu z Docker Desktop, a później przenieść wydanie na Ubuntu Server z Docker Engine. Użyj `compose.yaml` dla LAN i `compose.local.yaml` dla [prób na pojedynczym komputerze](../README.md). Podczas budowania obrazów i pobierania Caddy potrzebny jest internet. Rozgrywka może działać bez niego. Nie trzeba instalować Node.js na komputerach graczy.

## Przygotowanie

1. Ustal prywatny adres serwera i podsieć graczy. Przypisz nazwę, np. `arena.home.arpa`, do tego adresu w DNS obsługującym komputery graczy. Nie przekierowuj portów w routerze.
2. Skopiuj `.env.example` do `.env` przed edycją. Ustaw `ARENA_HOST` jako samą nazwę DNS, `ARENA_IP` jako adres interfejsu LAN i `ARENA_NET` jako dozwoloną podsieć CIDR. Wpisz UID i GID użytkownika, który utworzy plik hasła, według `id -u` i `id -g`. Zachowaj zgodność uprawnień przy montowaniu sekretu.
3. Na Macu otwórz Terminal w katalogu projektu. Wykonaj polecenia z bloku niżej w Bash. Na Ubuntu działają te same polecenia. Użyj osobnego hasła do gry o długości 10–128 znaków. Narzędzie odczytuje je bez wyświetlania. Na komputerze gospodarza można skorzystać z Node.js 26 albo z tego samego obrazu Node, który wykorzystuje gra.

```sh
# Uruchom w katalogu zawierającym compose.yaml
cp -n .env.example .env
id -u
id -g
```

Na Ubuntu podstaw katalog wdrożenia. Wpisz właściwe wartości do `.env` przed uruchomieniem usługi. Przykład adresów w repozytorium jest fikcyjny. Sprawdź bieżący adres w ustawieniach sieci i pobierz zakres sieci od administratora. Przygotuj skrót i uruchom usługi.

```sh
bash tools/set-password.sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail 40 game gateway
```

Serwer gry używa Argon2id, a plik `.secrets/arena` jest montowany tylko do usługi gry. Po zmianie hasła odtwórz usługę przez `docker compose up -d --force-recreate game`. Bieżące sesje wygasną. Serwer odrzuca zły origin i ogranicza próby logowania. Sesje są przechowywane w pamięci do 8 h.

4. Caddy wytwarza lokalne certyfikaty. Dla kontrolowanych komputerów uzgodnij z administratorem zaufanie do publicznego certyfikatu lokalnego urzędu. Zweryfikuj odcisk niezależnym kanałem. Chroń wolumen danych Caddy z kluczami prywatnymi. Kopiuj wyłącznie publiczny certyfikat.

```bash
docker compose cp gateway:/data/caddy/pki/authorities/local/root.crt ./arena-root.crt
openssl x509 -in arena-root.crt -noout -fingerprint -sha256
```

5. Ogranicz dostęp do TCP 443 do wybranego LAN również na zaporze obsługującej ruch Dockera. W Compose tylko brama publikuje port 443 na adresie `ARENA_IP`. Gra wewnątrz sieci Compose nasłuchuje na 4783. Przetestuj odmowę dostępu spoza podsieci. Nie pomijaj ostrzeżeń o certyfikacie.

W Docker Desktop na Macu ruch do publikowanych portów przechodzi przez proces `com.docker.backend`. Upewnij się, że ACL zapory gospodarza lub sieci przepuszcza klientów z wybranego LAN. W Caddy reguła `remote_ip` sprawdza widoczny adres połączenia. Jeżeli pośrednik zastępuje źródłowy adres IP, test z innego stanowiska może zakończyć się 403. W takim przypadku użyj wdrożenia na Ubuntu z widocznymi adresami źródłowymi lub uzgodnij filtrowanie na brzegu LAN z administratorem. Nie rozszerzaj w ciemno zakresu sieci. [Sieć Docker Desktop](https://docs.docker.com/desktop/features/networking/) i [adres klienta według Caddy](https://caddyserver.com/docs/caddyfile/matchers#remote-ip).

Dla wariantu z `127.0.0.1` używaj Docker Engine 28 lub nowszego, ponieważ starsze wydania miały ograniczenie izolacji na wspólnym segmencie sieci. [Publikowanie portów w Dockerze](https://docs.docker.com/engine/network/port-publishing/).

## Pierwsze połączenie

Otwórz `https://arena.home.arpa/` lub ustawioną nazwę na obu komputerach. Na pierwszym wybierz mapę, kliknij **Graj w LAN** i podaj pseudonim oraz hasło. Na drugim otwórz ten sam adres i wybierz **Dołącz**. Drugi identyczny pseudonim dostaje numer. W trybie drużynowym nowy gracz w trakcie rundy przejmuje miejsce bota na granicy rund. Po przerwie w połączeniu karta automatycznie ponawia próbę. Rezerwacja miejsca trwa do 60 s. Zamknięcie lub odświeżenie karty usuwa lokalny token powrotu.

W lobby gospodarz wybiera **Rozgrzewka**, następnie może nacisnąć Enter, żeby zacząć wcześniej. W meczu restartuje grę przez **Esc → Powtórz mecz**. Po zakończeniu wybiera **Rewanż**. Administrator może zrestartować rozgrywkę poleceniem `docker compose kill -s SIGUSR2 game`. Dotyczy to aktywnej gry LAN. `docker compose stop` zatrzymuje usługi. Po pobraniu obrazów `docker compose up -d --no-build --pull never` nadaje się do startu bez internetu.

Test odbioru na dwóch komputerach obejmuje trzy kolejne rundy bez odświeżenia. Sprawdź Tab, utratę fokusu, blokadę kursora, dźwięk, krótkie rozłączenie i powrót. Powtórz wejście do gry z wyłączonym dostępem do internetu i wyczyszczoną pamięcią podręczną. Warunek przejścia dalej to zgodny wynik po każdej rundzie, brak zacięć uniemożliwiających grę, brak podwójnego punktu i udany powrót.

Dłuższą próbę z zespołem poprowadzisz według [scenariusza spotkania i karty błędu](playtest.md). Po meczu wszyscy wychodzą przez menu, aby zwolnić wspólną arenę do wyboru następnego trybu. Pusta rezerwacja po nagłym zamknięciu karty wygasa po minucie.

## Migracja z Maca na Ubuntu

Przenieś kod wydania bez `node_modules`, `dist`, `test-results`, `.secrets`, `.env` i wolumenów lokalnej instancji. Ustaw DNS, adres i zakres sieci dla nowego gospodarza, wygeneruj nowy skrót i zbuduj obraz na docelowej architekturze. Dodaj tylko sprawdzoną paczkę `maps/local.bsmap`. Nowa instancja Caddy otrzyma własny urząd certyfikacji. Powtórz weryfikację odcisku i konfigurację zaufania na komputerach testowych. Ustawienia graczy pozostają w ich przeglądarkach pod danym adresem witryny.

## Dokumentacja

- [HTTPS i lokalny urząd certyfikacji Caddy](https://caddyserver.com/docs/automatic-https#local-https)
- [Sekrety Docker Compose](https://docs.docker.com/compose/how-tos/use-secrets/)
- [Argon2 w Node.js](https://nodejs.org/api/crypto.html#cryptoargon2algorithm-parameters-callback)
- [Pointer Lock](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API) i [ograniczenia Keyboard Lock](https://developer.mozilla.org/en-US/docs/Web/API/Keyboard/lock)
