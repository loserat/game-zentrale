[← Game-Zentrale](../README.md)

# Sammlung im Heimnetz betreiben

## Installation

Starte im Projektordner `./games.sh`. Das Skript benötigt eine POSIX-Shell, OpenSSL, Docker mit aktuellem Compose und beim ersten Start Zugriff auf das Image `node:24-alpine`. Es legt getrennte Passwörter an, startet die Dienste und meldet für jedes erreichbare Spiel `OK`. Der einmalige Dienst `keys` darf danach mit Status 0 beendet sein.

Für die Sammlung verwendet das Skript [compose.games.yaml](../compose.games.yaml) mit dem Projektnamen `twist-games`. Das bisherige `docker compose up -d` startet weiterhin nur die [Sudoku-Einzelinstallation](betrieb.md). Beide Varianten verwenden standardmäßig Port 8098. Betreibe sie auf demselben Rechner nur mit getrennten Ports und Datenträgern.

### Zugriff und Einladungen

Öffne am besten bereits am Rechner die WLAN-Adresse statt `localhost`. Auf dem Handy bezeichnet `localhost` das Handy selbst. Prüfe bei Problemen, ob der Rechner wach ist, die Geräte im selben Netzwerk sind und die Firewall die Ports 8098 bis 8104 im Heimnetz erlaubt.

| Einstellung | Beispiel | Wofür |
| --- | --- | --- |
| `TWIST_BIND` | `127.0.0.1` | Zugriff auf den Rechner beschränken. Ohne Angabe bindet Docker alle IPv4-Schnittstellen. |
| `TWIST_LAN_IP` | `192.0.2.10` | Durch die eigene WLAN-IPv4 ersetzen. Damit funktionieren Einladungen auch beim Öffnen über localhost. |
| `TWIST_PROJECT` | `twist-games` | Name des Docker-Projekts. Ein neuer Name ergibt neue Volumes. |
| `TWIST_SUBNET` | `10.240.15.0/28` | Optional für erschöpfte Docker-Adresspools. Nur ein freies privates Netz ohne Überschneidungen verwenden. |

Exportiere abweichende Werte vor den Befehlen in derselben Shell. Verwende bei jedem Start dieselben Einstellungen.

Die Zentrale braucht nur ihr eigenes Passwort aus `.secrets/zentrale`. Die internen Spielzugänge liegen in den anderen Dateien unter `.secrets/` und für Sudoku in `.admin-passwort.txt`. Das Setup behält vorhandene Dateien. Teile nur Einladungslinks mit Mitspielenden. Wer den privaten Link eines Tiers hat, kann es auch umbenennen. Bei einem Tisch ist der persönliche Zugang zum gespeicherten Platz vom gemeinsamen Tischcode getrennt.

## Futterpunkte

| Quelle | Gutschrift |
| --- | --- |
| Sudoku Twist | 1 pro 10 Punkte |
| Knüppel | 1 pro 5 Punkte am Servertisch, auch gegen den Bot |
| Blocksport | 1 pro 50 gesammelte Punkte |
| Alien ärgert sich | 30 für einen Sieg, 10 für eine Niederlage |
| quadro4quatschi | 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |

Öffne nach dem Spiel ein Tier im selben Browser unter demselben Hostnamen. Die Spiele übergeben signierte Punktestände per Cookie. Der Futterladen verrechnet nur den Zuwachs. Der Rechner erzeugt die Schlüssel beim Start. Der private Schlüssel verbleibt im jeweiligen Spielvolume, der öffentliche Teil im Tiervolume. Gleiche Namen auf unterschiedlichen Geräten verbinden keine Konten.

Karotte und Leckerli kosten jeweils 10 Futterpunkte, Gurke und Fisch jeweils 15. Einen Einkauf findest du im Futterkorb des Tiers. Alle Personen mit Zugang zu diesem Tier dürfen daraus füttern.

## Verwaltung und Datenschutz

Die Verwaltung zeigt auch private Spiele im Heimnetz. Informiere Mitspielende vorab über die sichtbaren Namen, Spielverläufe und die automatische Sudoku-Liveansicht einschließlich Notizen. Bei einer Pause oder einem Tabwechsel sieht der Admin den zuletzt gespeicherten Stand. Beim Einlösen einer Sudoku-Belohnung beginnt eine Frist von 24 Stunden. Auch nach Ablauf bleibt die Aufgabe offen, bis sie als erledigt markiert wird.

Unter **Aufräumen** kannst du nach 7, 30 oder 90 Tagen Inaktivität filtern. Die Inaktivität beruht auf dem gespeicherten Stand und dem letzten bekannten Kontakt. Namenlose Sudoku-Profile ohne sichtbaren Fortschritt und ohne Sicherungen haben einen eigenen Filter. Prüfe die Auswahl vor dem Bestätigen.

Die Spiele prüfen Aktivität und Änderungen vor jedem Eingriff erneut. Offene Belohnungen verhindern das Entfernen eines Profils. Ein Tisch umfasst beide Plätze und die früheren Ergebnisse. Ein Tier verliert bei endgültiger Löschung auch seinen Vorrat. Das persönliche Futterkonto und die für seinen Saldo notwendigen Buchungen bleiben bestehen.

Der Papierkorb bleibt bis zum Wiederherstellen oder endgültigen Löschen erhalten. Zum endgültigen Löschen musst du `LÖSCHEN` eingeben. Lokale Browserdaten und externe Sicherungen bleiben erhalten. Eine Sperrmarke verhindert, dass ein altes Gerät ein gelöschtes Profil direkt wieder hochlädt. Ein noch unbesetzter Gastplatz am Spieltisch läuft weiterhin nach 24 Stunden ab.

## Sichern und aktualisieren

Schließe vor einer Sicherung die Spiele auf allen Geräten. Das folgende Beispiel gilt für das Standardprojekt. Bei einem anderen Projektnamen passe `-p` an. Die Sicherung enthält private Zugänge und gehört an einen geschützten Ort.

```sh
(
  set -eu
  umask 077
  ziel="backups/sammlung-$(date +%Y%m%d-%H%M%S)"
  mkdir -p backups
  mkdir "$ziel"
  ./games.sh stop
  trap './games.sh start' EXIT
  cp -R .secrets .admin-passwort.txt rewards.json "$ziel/"
  docker compose -p twist-games -f compose.games.yaml run --rm --no-deps -T keys \
    tar -czf - -C /keys . > "$ziel/daten.tar.gz"
  tar -tzf "$ziel/daten.tar.gz" > /dev/null
  echo "$ziel"
)
```

Der Dienst `keys` bindet alle sechs Volumes unter `/keys` ein. Die Sicherung umfasst die Datenbank, Spielstände, Papierkörbe und Schlüssel. Browserzugänge der Spieler separat sichern. Für eine Wiederherstellungsprobe einen frischen Klon, einen eigenen Projektnamen und leere Volumes verwenden. Kopiere die Konfigurationsdateien aus der Sicherung in den Klon. Entpacke das Archiv vor dem ersten Start mit `docker compose -p twist-probe -f compose.games.yaml run --rm --no-deps -T keys tar -xzf - -C /keys < daten.tar.gz`. Starte auf einem getrennten Rechner oder bei freien Ports mit `TWIST_PROJECT=twist-probe ./games.sh`.

Zum Aktualisieren nach einer erfolgreichen Sicherung im Repository `git pull --ff-only` und dann `./games.sh update` ausführen. Dabei starten die Dienste neu. Mit `./games.sh stop` hältst du sie an. **Kein `down -v` auf einer bestehenden Installation verwenden.** Dieser Befehl entfernt die Datenträger.

## Bestehendes Sudoku übernehmen

Der folgende Weg gilt für die bisherige einzelne Sudoku-Installation ohne verbundenes Futterkonto. Falls mehrere Spiele bereits zusammen Futterpunkte vergeben, sichere alle zugehörigen Datenträger gemeinsam. Übernimm sie mit ihren zusammengehörigen Schlüsseln in eine getrennte Testinstallation.

1. Erstelle in der alten Installation ein [geprüftes Sudoku-Archiv](betrieb.md#eine-unabhängige-sicherung-erstellen). Bewahre auch die lokale `rewards.json` und den privaten Wiederherstellungscode auf. Halte den alten Dienst an.
2. Klone das Projekt in einen neuen Ordner und kopiere dorthin das Archiv als `backups/sudoku.tar.gz` und die gewünschte `rewards.json`. Verwende einen neuen, noch ungenutzten Projektnamen und leere Volumes.
3. Führe im neuen Ordner die folgenden Befehle aus.

```sh
export TWIST_PROJECT=twist-umzug
./games.sh setup
docker compose -p "$TWIST_PROJECT" -f compose.games.yaml run --rm --no-deps -T sudoku \
  tar -xzf - -C /data < backups/sudoku.tar.gz
./games.sh
```

Prüfe Profile, Sicherungen und Punkte im Adminbereich, bevor ihr weiterspielt. Nutze anschließend weiterhin denselben Projektnamen und dieselbe Browseradresse. Die bisherige Installation bleibt als Rückweg erhalten.

## Projektaufbau

| Pfad | Inhalt |
| --- | --- |
| [Projektwurzel](../) | Sudoku Twist mit Spiel, Adminseite und bisheriger Compose-Datei |
| [apps/hub](../apps/hub) | Katalog, gemeinsame Anmeldung und Weiterleitung erlaubter Admin-Aktionen |
| [apps/knueppel](../apps/knueppel) | Würfelspiel, Bot, Tischverlauf und WLAN-Einladungen |
| [apps/blocksport](../apps/blocksport) | Spielfeld, Steuerung und Bestenliste |
| [apps/boards](../apps/boards) | Gemeinsamer Spielserver für Alien und quadro4quatschi mit getrennten Volumes |
| [apps/pets](../apps/pets) | Ponygotchi, KotZi und SQLite-Futterkonto |
| [shared](../shared) und [cleanup.js](../cleanup.js) | QR-Codes, Futterbelege und Papierkorb |
| [scripts](../scripts) | Ersteinrichtung der Schlüssel und Verbindungstest |

Zum Entwickeln genügt Node.js 24. `node --test` prüft die Spielregeln und die Server mit temporären Daten. Die Zentrale erreicht ihre Spielserver im Compose-Netz über die Dienstnamen. Sie greift nicht direkt auf die Spielvolumes zu.
