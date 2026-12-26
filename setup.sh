#!/bin/sh
# Prepare a new installation without overwriting existing secrets or rewards.
set -eu
cd "$(dirname "$0")"
umask 077
set -C
if [ ! -e .admin-passwort.txt ]; then
  password=$(openssl rand -hex 18)
  printf '%s\n' "$password" > .admin-passwort.txt
  unset password
fi
if [ ! -f .admin-passwort.txt ] || [ "$(wc -c < .admin-passwort.txt)" -lt 16 ]; then
  echo 'Bitte .admin-passwort.txt prüfen. Erwartet wird eine Datei mit mindestens 16 Zeichen.' >&2
  exit 1
fi
if [ ! -e rewards.json ]; then
  cat rewards.example.json > rewards.json
fi
if [ ! -f rewards.json ]; then
  echo 'Bitte rewards.json prüfen. Erwartet wird eine Datei.' >&2
  exit 1
fi
echo 'Konfiguration bereit. Das Admin-Passwort steht in .admin-passwort.txt.'
