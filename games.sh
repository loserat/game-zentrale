#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
compose() {
  if [ -n "${TWIST_SUBNET:-}" ]; then
    set -- -f compose.network.yaml "$@"
  fi
  docker compose -p "${TWIST_PROJECT:-twist-games}" -f compose.games.yaml "$@"
}
prepare() {
  ./setup.sh
  mkdir -p .secrets
  for game in zentrale knueppel blocksport ponygotchi alien quadro flotte bruno paare muehle; do
    file=".secrets/$game"
    if [ ! -e "$file" ]; then
      (set -C; openssl rand -hex 24 > "$file")
    fi
    if [ ! -f "$file" ] || [ "$(wc -c < "$file")" -lt 17 ]; then
      echo "Ungültige Passwortdatei $file" >&2
      exit 1
    fi
  done
  echo 'Das Passwort der Game-Zentrale liegt in .secrets/zentrale.'
}
case "${1:-start}" in
  setup) prepare; compose config --quiet ;;
  start|update)
    prepare
    if [ "${1:-start}" = update ]; then
      compose up -d --force-recreate --wait --wait-timeout 120
    else
      compose up -d --wait --wait-timeout 120
    fi
    compose exec -T zentrale node /suite/check.js
    echo 'Game-Zentrale öffnen unter http://localhost:8100'
    ;;
  check) compose exec -T zentrale node /suite/check.js ;;
  status) compose ps -a ;;
  stop) compose stop ;;
  logs) compose logs --tail=80 ;;
  *) echo 'Aufruf: ./games.sh [start|setup|check|status|stop|update|logs]' >&2; exit 2 ;;
esac
