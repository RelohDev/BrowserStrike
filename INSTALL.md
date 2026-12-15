# Instalacja Browser Strike 0.20.0 na Ubuntu Server

Instrukcja dotyczy prywatnej sieci LAN. Na serwerze działają gra i brama Caddy. Gracze korzystają z Chrome lub Edge na komputerze z WebGL 2. Serwer nie potrzebuje GPU ani lokalnej instalacji Node.js. Do pierwszego pobrania i zbudowania obrazów potrzebny jest internet.

## 1. Przygotuj serwer

Użyj zwykłego konta z dostępem do `sudo` na Ubuntu Server 24.04 LTS. Jeśli masz już działające Docker Engine, Buildx i polecenie `docker compose`, przejdź do kontroli instalacji. Na nowym serwerze zainstaluj je z [repozytorium APT Dockera dla Ubuntu](https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository). Wybierz stabilne wydanie z wtyczką Compose. Przy istniejącej instalacji nie usuwaj pakietów ani danych innych usług bez sprawdzenia zależności.

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl openssl nano
sudo docker version
sudo docker buildx version
sudo docker compose version
ip -br -4 address
ip -4 route
sudo ss -ltn 'sport = :443'
```

Wybierz stały adres IPv4 interfejsu LAN z wolnym portem TCP 443. Przed startem ogranicz ruch przychodzący na ten port do podsieci graczy na zaporze obsługującej ruch kontenerów lub na brzegu sieci. [Docker może ominąć reguły UFW](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw). Nie przekierowuj portów w routerze i nie wystawiaj portu gry 4783 do internetu.

## 2. Pobierz wydanie

Wykonaj w Bash na serwerze. Paczka zawiera pliki do budowy obrazu, komplet zasobów gry, konfigurację i narzędzie do ustawienia hasła. Ten wariant pomija historię, zrzuty i narzędzia programistyczne.

```bash
cd "$HOME"
release=https://github.com/RelohDev/BrowserStrike/releases/download/v0.20.0
archive=BrowserStrike-v0.20.0-server.tar.gz
curl -fLO "$release/$archive" &&
  curl -fLO "$release/$archive.sha256" &&
  sha256sum --check "$archive.sha256" &&
  tar -xzf "$archive" &&
  cd BrowserStrike-v0.20.0
```

Przejdź dalej tylko po poprawnym sprawdzeniu sumy i wejściu do katalogu. Zamiast paczki możesz sklonować [pełny kod wydania](https://github.com/RelohDev/BrowserStrike/tree/v0.20.0) poleceniem `git clone --branch v0.20.0 --depth 1 https://github.com/RelohDev/BrowserStrike.git BrowserStrike-v0.20.0` i wejść do tego katalogu.

## 3. Ustaw adres, DNS i hasło

Przykład zakłada IP serwera `192.168.10.8`, podsieć graczy `192.168.10.0/24` i nazwę `arena.home.arpa`. **Zamień te trzy wartości na własne**. Ustaw lokalny rekord DNS typu A wskazujący na serwer. Na potrzeby próby można zamiast tego dodać w pliku hosts każdego komputera gracza wiersz `192.168.10.8 arena.home.arpa` z właściwym adresem i nazwą. W przeglądarce używaj dokładnie tej nazwy.

Poniższy blok tworzy plik przy pierwszej instalacji. Jeśli istnieje już `.env`, edytuj go i zachowaj ustawienia poprzedniej instalacji. Host podaj małymi literami, bez `https://`, portu i końcowego ukośnika. UID i GID muszą należeć do użytkownika tworzącego plik hasła.

```bash
umask 077
if [ ! -e .env ]; then
  cat > .env <<EOF
ARENA_HOST=arena.home.arpa
ARENA_IP=192.168.10.8
ARENA_NET=192.168.10.0/24
ARENA_UID=$(id -u)
ARENA_GID=$(id -g)
EOF
fi
nano .env
```

Wprowadź osobne hasło gry o długości 10–128 znaków. Uruchom skrypt ze swojego konta. Opcja `--sudo` nadaje uprawnienia do uruchomienia Dockera, a plik pozostaje własnością bieżącego użytkownika. Jeśli używasz Dockera bez `sudo`, pomiń tę opcję i prefiks `sudo` przy poleceniach Dockera.

```bash
bash tools/set-password.sh --sudo
```

Skrypt tworzy skrót Argon2id w `.secrets/arena`. Plik jest [sekretem Compose](https://docs.docker.com/compose/how-tos/use-secrets/). Zachowaj go na serwerze. Nie umieszczaj hasła w poleceniu, w `.env` ani w repozytorium.

## 4. Uruchom grę

```bash
sudo docker compose config --quiet &&
  sudo docker compose up -d --build --wait
sudo docker compose ps
sudo docker compose logs --tail 40 game gateway
```

Obie usługi powinny działać bez restartów. Tylko `gateway` publikuje port 443 na adresie `ARENA_IP`. Odczekaj kilka sekund na utworzenie lokalnego urzędu certyfikacji, a następnie wyeksportuj jego publiczny certyfikat i odczytaj odcisk.

```bash
sudo docker compose cp gateway:/data/caddy/pki/authorities/local/root.crt ./arena-root.crt
sudo openssl x509 -in arena-root.crt -noout -subject -fingerprint -sha256
```

## 5. Sprawdź HTTPS i wejdź do gry

Przekaż administratorowi komputerów graczy **tylko plik `arena-root.crt`**. Zweryfikuj z nim odcisk SHA-256 niezależnym kanałem, zanim certyfikat zostanie dodany do zaufanych głównych urzędów systemu lub przeglądarki. [Lokalne HTTPS w Caddy](https://caddyserver.com/docs/automatic-https#local-https) wymaga zaufania na komputerze klienta. Chroń wolumen `certificates` i klucze prywatne. Nie pomijaj ostrzeżeń przeglądarki.

Na komputerze z dozwolonej podsieci, w katalogu z publicznym certyfikatem, wykonaj poniższą próbę z rzeczywistą nazwą gry.

```bash
openssl x509 -in arena-root.crt -noout -fingerprint -sha256
curl --fail --show-error --cacert arena-root.crt https://arena.home.arpa/api/status
```

W odpowiedzi przed zalogowaniem oczekuj `"private":true`, `"auth":false` i `"version":14`. W tym API liczba 14 oznacza wersję protokołu. Numer gry 0.20.0 widać w menu.

Otwórz **https://arena.home.arpa/** pod swoją nazwą. Wybierz **Graj z botem** do próby w pojedynkę. Do meczu sieciowego kliknij **Graj w LAN**, wpisz pseudonim oraz hasło. Drugi gracz otwiera ten sam adres i wybiera **Dołącz**. Sprawdź też, czy komputer spoza dozwolonej podsieci ma odmowę dostępu.

### Test Terminalu Północnego

Po aktualizacji z 0.19.0 odśwież stronę na każdym stanowisku. W menu powinna widnieć wersja 0.20.0. Na kafelku mapy wybierz **Punkty A/B → Terminal Północny → 12 na 12**. Kliknij **Wybierz**, a potem **Graj w LAN**. Gospodarz wybiera mapę dla pokoju. Dwie kolumny w lobby powinny zawierać po 12 miejsc. Boty uzupełniają wolne miejsca.

W rozgrzewce sprawdź z drugiego stanowiska, czy po rozbiciu szyby można przejść przez otwór na obu komputerach. Po starcie rundy szyba powinna wrócić. Wersja 0.20.0 korzysta z tych samych usług i portów co poprzednia.

## Utrzymanie

W katalogu wydania używaj tych poleceń. Zatrzymanie lub odtworzenie gry kończy bieżący mecz i unieważnia sesje.

| Cel | Polecenie |
| --- | --- |
| Logi | `sudo docker compose logs --tail 80 game gateway` |
| Zatrzymanie | `sudo docker compose stop` |
| Start z lokalnymi obrazami | `sudo docker compose up -d --no-build --pull never --wait` |
| Zmiana hasła | `bash tools/set-password.sh --sudo && sudo docker compose up -d --force-recreate game` |
| Zmiana nazwy lub zakresu LAN | Edytuj `.env`, sprawdź DNS i uruchom `sudo docker compose up -d --force-recreate --wait`. |

Przed aktualizacją zachowaj bezpieczną kopię `.env`, `.secrets`, własnych map i danych Caddy. Rozpakuj nową wersję do osobnego katalogu, odtwórz konfigurację z tym samym właścicielem i wykonaj krok 4. Projekt Compose ma stałą nazwę `browser-strike`. Nie uruchamiaj dwóch wydań jednocześnie. W razie problemu zbuduj ponownie poprzednie wydanie z jego katalogu. Unikaj `down -v`, bo usuwa też wolumen lokalnego urzędu certyfikacji.

| Objaw | Co sprawdzić |
| --- | --- |
| `permission denied` przy `/run/secrets/arena` | Porównaj `id -u`, `id -g` i `stat -c '%u:%g %a' .secrets/arena` z `.env`. Odtwórz plik hasła z właściwego konta i odtwórz usługę. |
| Port jest zajęty lub adres niedostępny | Zweryfikuj adres interfejsu i nasłuch na porcie 443 w kroku 1. |
| HTTP 403 | Zweryfikuj nazwę w przeglądarce, rekord DNS, podsieć i adres klienta widoczny dla Caddy. |
| Błąd certyfikatu | Porównaj nazwę hosta i odcisk publicznego certyfikatu z bieżącym serwerem. |

Więcej informacji zawierają [konfiguracja LAN](https://github.com/RelohDev/BrowserStrike/blob/v0.20.0/docs/lan.md) oraz [scenariusz testów](https://github.com/RelohDev/BrowserStrike/blob/v0.20.0/docs/playtest.md).
