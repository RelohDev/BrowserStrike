#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
docker_cmd=(docker)
case "${1:-}" in
  --sudo)
    # Elevate Docker only. The bind mount and the hash belong to the caller.
    sudo -v
    docker_cmd=(sudo -n docker)
    ;;
  "") ;;
  *) printf 'Użycie: bash tools/set-password.sh [--sudo]\n' >&2; exit 2 ;;
esac
read -r -s -p 'Hasło gry > ' arena_password
printf '\n'
trap 'unset arena_password' EXIT
if [[ ${1:-} != --sudo ]] && command -v node > /dev/null && node -e 'process.exit(process.versions.node.split(".")[0] >= 26 ? 0 : 1)'; then
  printf '%s' "$arena_password" | node tools/secret.ts
else
  mkdir -p .secrets
  printf '%s' "$arena_password" | "${docker_cmd[@]}" run --rm --interactive --user "$(id -u):$(id -g)" \
    -v "$PWD/.secrets:/app/.secrets" -v "$PWD/tools/secret.ts:/app/secret.ts:ro" \
    -w /app node:26-bookworm-slim node secret.ts
fi
