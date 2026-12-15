#!/bin/sh
set -eu
lan_compose() {
  if [ "${BS_USE_SNAPSHOT:-0}" = "1" ]; then
    set -- -f "$PWD/.local-game/snapshot.json" "$@"
  fi
  docker compose -p "browser-strike-check-$$" -f tests/lan.compose.yaml "$@"
}
trap 'lan_compose down --volumes' EXIT
lan_compose up --no-build --detach
# Wait for both Node and Caddy's short-lived CA.
for attempt in $(seq 1 25)
do
  if lan_compose exec -T gateway test -s /data/caddy/pki/authorities/local/root.crt &&
     lan_compose exec -T game node -e "require('net').connect(4783,'127.0.0.1').on('error',()=>process.exit(1)).on('connect',()=>process.exit(0))"
  then
    lan_compose exec -T gateway cat /data/caddy/pki/authorities/local/root.crt | lan_compose exec -T game node /app/tests/lan.ts
    exit 0
  fi
  sleep 1
done
echo "Serwer testowy nie wystartował."
exit 1
