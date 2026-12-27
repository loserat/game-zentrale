[← Game-Zentrale](../README.md)

# Sammlung im Heimnetz betreiben

[Installation](#installation) · [Zusammen spielen](#zusammen-spielen) · [Futterpunkte](#futterpunkte) · [Tierpflege](#freundschaft-und-tricks) · [Verwaltung](#verwaltung-und-datenschutz) · [Sicherung](#sichern-und-aktualisieren) · [Fehlersuche](#fehlersuche) · [Projektaufbau](#projektaufbau)

## Installation

Starte im Projektordner `./games.sh`. Das Skript benötigt eine POSIX-Shell, OpenSSL, Docker mit aktuellem Compose und beim ersten Start Zugriff auf das Image `node:24-alpine`. Es legt getrennte Passwörter an, startet die Dienste und meldet für jedes erreichbare Spiel `OK`. Der einmalige Dienst `keys` darf danach mit Status 0 beendet sein.

Die [Spielanleitungen](spiele.md) erklären die Bedienung für alle elf Spiele. Für die Sammlung verwendet das Skript [compose.games.yaml](../compose.games.yaml) mit dem Projektnamen `twist-games`. Das bisherige `docker compose up -d` startet weiterhin nur die [Sudoku-Einzelinstallation](betrieb.md). Beide Varianten verwenden standardmäßig Port 8098. Betreibe sie auf demselben Rechner nur mit getrennten Ports und Datenträgern.

### Zugriff und Einladungen

Öffne am besten bereits am Rechner die WLAN-Adresse statt `localhost`. Auf dem Handy bezeichnet `localhost` das Handy selbst. Prüfe bei Problemen, ob der Rechner wach ist, die Geräte im selben Netzwerk sind und die Firewall die Ports 8098 bis 8107 und 8109 im Heimnetz erlaubt.

| Einstellung | Beispiel | Wofür |
| --- | --- | --- |
| `TWIST_BIND` | `127.0.0.1` | Zugriff auf den Rechner beschränken. Ohne Angabe bindet Docker alle IPv4-Schnittstellen. |
| `TWIST_LAN_IP` | `192.0.2.10` | Durch die eigene WLAN-IPv4 ersetzen. Damit funktionieren Einladungen auch beim Öffnen über localhost. |
| `TWIST_PROJECT` | `twist-games` | Name des Docker-Projekts. Ein neuer Name ergibt neue Volumes. |
| `TWIST_SUBNET` | `10.240.15.0/28` | Optional für erschöpfte Docker-Adresspools. Nur ein freies privates Netz ohne Überschneidungen verwenden. |

Exportiere abweichende Werte vor den Befehlen in derselben Shell. Verwende bei jedem Start dieselben Einstellungen.

## Zusammen spielen

Bei Knüppel, Alien ärgert sich, quadro4quatschi, Flottenfunk, Bruno, Paaradies und MühlenMischmasch zeigt die Game-Zentrale oben **Offene Tische**, sobald jemand im WLAN auf einen Mitspieler wartet. Lasst den Tisch auf dem ersten Gerät geöffnet. Tippt auf dem zweiten Gerät beim gewünschten Spiel auf **Beitreten** und bestätigt euren Namen. Auch im Spiel lässt sich ein freier Platz direkt auswählen.

Wer die Zentrale oder das Spiel erreichen kann, sieht bei offenen Tischen den Namen des Gastgebers und kann den freien Platz belegen. Die Liste aktualisiert sich automatisch. Nach dem Beitritt oder kurz nachdem der Gastgeber den Tab verlassen hat, verschwindet der Eintrag. Bestehende Plätze bleiben an den jeweiligen Browser gebunden.

Die Zentrale braucht nur ihr eigenes Passwort aus `.secrets/zentrale`. Die internen Spielzugänge liegen in den anderen Dateien unter `.secrets/` und für Sudoku in `.admin-passwort.txt`. Das Setup behält vorhandene Dateien. Teile nur Einladungslinks mit Mitspielenden. Wer den privaten Link eines Tiers hat, kann es auch umbenennen. Bei einem Tisch ist der persönliche Zugang zum gespeicherten Platz vom gemeinsamen Tischcode getrennt.

## Futterpunkte

Unter **Verwaltung → Punkte & Boni** kannst du für jedes Spiel die Standardwerte unten ändern. Lege für Punktespiele die Umrechnung fest, für Duelle den Wert je Ergebnis und für jedes Spiel zusätzliche FP pro Abschluss. Eine Auszahlung von 0 FP deaktiviert den jeweiligen Teil. Bei den Tieren sind die Tageswerte und ein zusätzlicher Bonus für aufeinanderfolgende Pflegetage einstellbar.

Der Rundenbonus beträgt zunächst 5 FP für jede zehnte abgeschlossene Partie pro Spiel und Futterkonto. Seit der Umstellung zählen gelöste Sudokus, beendete Blocksport-Runden und abgeschlossene Partien am Server, auch an verschiedenen Tischen und gegen Bots. Ältere Abschlüsse zählen nicht zur Serie. Eine Revanche zählt erst bei ihrem Abschluss. Den Stand findest du im **Futterladen → Wie sammle ich Punkte?**.

Es gilt die Einstellung bei Eingang des Belegs im Futterkonto. Bereits verbuchte Punkte bleiben erhalten. Bei einer Änderung des Intervalls läuft der Zähler weiter. Wenn du bei 12 Partien auf einen Bonus alle 5 Partien wechselst, folgt der nächste Bonus bei Partie 15. Die Spielwertung und das Sudoku-Guthaben für Belohnungen bleiben getrennt.

| Quelle | Gutschrift |
| --- | --- |
| Sudoku Twist | 1 pro 10 Punkte |
| Knüppel | 1 pro 5 Punkte am Servertisch, auch gegen den Bot |
| Blocksport | 1 pro 50 gesammelte Punkte |
| Alien ärgert sich | 30 für einen Sieg, 10 für eine Niederlage |
| quadro4quatschi | 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |
| Flottenfunk | 30 für einen Sieg, 10 für eine Niederlage |
| Paaradies | Solo 1 pro Paar bei Abschluss, im Duell 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |
| Bruno | 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |
| MühlenMischmasch | 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |

Öffne nach dem Spiel ein Tier im selben Browser unter demselben Hostnamen. Die Spiele übergeben signierte Punktestände per Cookie. Der Futterladen verrechnet nur den Zuwachs. Der Rechner erzeugt die Schlüssel beim Start. Der private Schlüssel verbleibt im jeweiligen Spielvolume, der öffentliche Teil im Tiervolume. Gleiche Namen auf unterschiedlichen Geräten verbinden keine Konten.

Karotte und Leckerli kosten jeweils 10 Futterpunkte, Gurke und Fisch jeweils 15. Einen Einkauf findest du im Futterkorb des Tiers. Alle Personen mit Zugang zu diesem Tier dürfen daraus füttern.

## Freundschaft und Tricks

Tippe in Ponygotchi oder KotZi auf **Freundschaft**. Die drei Aufgaben lassen sich auch gemeinsam erfüllen. Für einen Pflegetag müsst ihr das Tier füttern, streicheln und mit ihm spielen. Gratisfutter zählt mit. Um Mitternacht in Berlin beginnt der nächste Tag.

| Tage in Folge | Futterpunkte pro abgeschlossenem Tag (Standard) |
| --- | ---: |
| 1–2 | 2 |
| 3–6 | 5 |
| Ab 7 | 10 |

Die letzte Aufgabe löst die Gutschrift aus. Pro Tag gibt es einen Bonus je Tier und höchstens einen pro Tierart auf jedem Futterkonto. Fehlt bei der letzten Aufgabe der Zugriff auf das Konto, kannst du den Bonus am selben Tag unter **Freundschaft** abholen.

Ein ausgelassener Tag beendet die Serie. Der Rekord bleibt. Erst ab dem zweiten vollen Tag ohne Pflege verliert das Tier täglich zwei Herzen. Fürs Streicheln gibt es ein Herz, fürs Füttern zwei und fürs Spielen drei. Pro Tag können zwölf Herzen dazukommen. Je zwölf Herzen steigt die Freundschaft um eine Stufe. Streicheln bringt mit jeder Stufe einen Punkt mehr Freude, bis zu fünf extra.

Jeder Trick braucht drei Übungen zu je fünf Energie. Gelernte Tricks bleiben bei einem Stufenverlust erhalten und wirken automatisch. Das Vorführen kostet keine Energie.

| Ab Stufe | Ponygotchi | KotZi | Dauerhafter Effekt |
| --- | --- | --- | --- |
| 1 | Hufgruß | Pfötchen | 4 Freude extra beim Streicheln |
| 2 | Verbeugung | Katzenknicks | 4 Sättigung extra pro Fütterung |
| 4 | Wiesentanz | Pfotentanz | Spielen kostet 10 statt 15 Energie |

## Verwaltung und Datenschutz

Öffne am Rechner [die Verwaltung](http://localhost:8100/admin) mit dem Passwort aus `.secrets/zentrale`. Das Passwort in `.admin-passwort.txt` gehört zur separaten Sudoku-Verwaltung. Melde dich auf gemeinsam genutzten Geräten nach der Sitzung ab.

| Aufgabe | Wo und wie |
| --- | --- |
| Eine Prämie erfüllen | In **Übersicht** die offene Einlösung und die Restzeit prüfen. Nach dem Erfüllen **Als erfüllt melden → Bestätigung anfragen** wählen. Das betreffende Profil bestätigt den Erhalt im Sudoku-Geschenk. |
| Jahresstatistik ansehen | Unter **Sudoku Twist → Belohnungen → Jahresrückblick** Jahr und Profil wählen. Die Auswertung zählt alle datierten Einlösungen der vorhandenen Profile, auch ältere als die zehn zuletzt erledigten. |
| Sudoku-Prämien oder Drehbonus ändern | Unter **Sudoku Twist** den Katalog oder **Drehbonus** öffnen. 0 Punkte deaktivieren den Bonus. Ein Limit von 0 bedeutet unbegrenzt. Bereits verdiente Drehboni bleiben erhalten. |
| Einlösungen begrenzen | **Sudoku Twist → Belohnungen → Einlöselimits** öffnen. Jedes Profil hat ein eigenes Kontingent für alle Prämien zusammen. Mit 0 schaltest du die jeweilige Grenze aus. |
| Futterpunkte ändern | Unter **Punkte & Boni** das Spiel wählen, die Vorschau prüfen und speichern. Für 5 zusätzliche FP nach jeweils 10 Spielen das Intervall auf 10 und den Bonus auf 5 setzen. |
| Spielstand zurückholen | Unter **Sudoku Twist** das Profil und die Sicherung prüfen, dann **Laden** wählen. Die App sichert den aktuellen Stand zuvor. |
| Tisch prüfen | Das Spiel wählen und den Tisch öffnen. Bei Bruno bleiben Handkarten privat. Bei Flottenfunk sind versteckte Positionen und Sonarwerte ausgenommen. |
| Tierpflege prüfen | Unter **Ponygotchi** oder **KotZi** ein Tier wählen. Die Detailansicht zeigt die heutigen Aufgaben, die Serie und gelernte Tricks. |

**Beispiel für Einlöselimits.** Wähle 2 Einlösungen in 24 Stunden, 6 Stunden Abstand und höchstens 1 offene Belohnung. Wer um 9 Uhr einen Kaffee einlöst, kann frühestens um 15 Uhr einen Filmabend einlösen, sofern der Kaffee erledigt ist. Danach ist die nächste Einlösung frühestens am Folgetag um 9 Uhr möglich. Das Zeitfenster verschiebt sich laufend. Es gibt keinen Neustart um Mitternacht. Auch vor einer Änderung gespeicherte Einlösungen zählen mit.

Für die **24-Stunden-Frist** zählt der Zeitpunkt, zu dem der Admin die Erfüllung meldet. Bei **Noch nicht** läuft die ursprüngliche Frist weiter. Der Admin kann die Erfüllung erneut melden. Bis **Ja, erhalten** bleibt die Belohnung offen, belegt einen Platz im Limit und schützt das Profil beim Aufräumen. Bereits vor dem Update abgeschlossene Einlösungen bleiben erledigt.

Die Verwaltung zeigt auch private Spiele im Heimnetz. Informiere Mitspielende vorab über die sichtbaren Namen, Spielverläufe und die automatische Sudoku-Liveansicht einschließlich Notizen. Bei einer Pause oder einem Tabwechsel sieht der Admin den zuletzt gespeicherten Stand.

Unter **Aufräumen** kannst du nach 7, 30 oder 90 Tagen Inaktivität filtern. Die Inaktivität beruht auf dem gespeicherten Stand und dem letzten bekannten Kontakt. Namenlose Sudoku-Profile ohne sichtbaren Fortschritt und ohne Sicherungen haben einen eigenen Filter. Prüfe die Auswahl vor dem Bestätigen.

Die Spiele prüfen Aktivität und Änderungen vor jedem Eingriff erneut. Offene Belohnungen verhindern das Entfernen eines Profils. Ein Tisch umfasst beide Plätze und die früheren Ergebnisse. Ein Tier verliert bei endgültiger Löschung auch seinen Vorrat. Das persönliche Futterkonto und die für seinen Saldo notwendigen Buchungen bleiben bestehen.

Der Papierkorb bleibt bis zum Wiederherstellen oder endgültigen Löschen erhalten. Zum endgültigen Löschen musst du `LÖSCHEN` eingeben. Lokale Browserdaten und externe Sicherungen bleiben erhalten. Eine Sperrmarke verhindert, dass ein altes Gerät ein gelöschtes Profil direkt wieder hochlädt. Ein noch unbesetzter Gastplatz am Spieltisch läuft weiterhin nach 24 Stunden ab.

## Sichern und aktualisieren

Schließe vor einer Sicherung die Spiele auf allen Geräten. Das Beispiel hält die Sammlung für den Export an und startet sie danach wieder. Es gilt für die mit `./games.sh` installierte Sammlung. Bei einem anderen Projektnamen exportiere vorab den bisherigen Wert von `TWIST_PROJECT`. Bei getrennt installierten Spielen müssen die jeweiligen Projekte einzeln gesichert werden. Die Sicherung enthält private Zugänge und gehört an einen geschützten Ort.

```sh
(
  set -eu
  umask 077
  ziel="backups/sammlung-$(date +%Y%m%d-%H%M%S)"
  mkdir -p backups
  mkdir "$ziel"
  git rev-parse HEAD > "$ziel/commit.txt"
  ./games.sh stop
  trap './games.sh start' EXIT
  cp -R .secrets .admin-passwort.txt rewards.json "$ziel/"
  if [ -f .env ]; then cp .env "$ziel/"; fi
  docker compose -p "${TWIST_PROJECT:-twist-games}" -f compose.games.yaml run --rm --no-deps -T keys \
    tar -czf - -C /keys . > "$ziel/daten.tar.gz"
  tar -tzf "$ziel/daten.tar.gz" > /dev/null
  echo "$ziel"
)
```

Der Dienst `keys` bindet die Datenvolumes unter `/keys` ein. Im aktuellen Stand sind es zehn. Prüfe bei einer älteren Installation die Liste im zugehörigen Compose-Stand mit `docker compose -f compose.games.yaml config --volumes`. Die Sicherung umfasst die Datenbank, Spielstände, Papierkörbe und Schlüssel. Die Browserzugänge der Spieler liegen außerhalb dieses Archivs. Bewahre die privaten Links und Wiederherstellungscodes getrennt auf. Sichere auch abweichende Einstellungen aus der Shell, etwa `TWIST_PROJECT` und `TWIST_SUBNET`.

### Wiederherstellung prüfen

Verwende einen frischen Klon auf einem getrennten Rechner mit freien Ports. Wähle einen noch unbenutzten Projektnamen. Die Probe braucht eigene leere Volumes. Verwende zuerst den Code der Sicherung, damit die eingebundenen Verzeichnisse zum Archiv passen. Ältere Archive enthalten gegebenenfalls `hirn` anstelle von `muehle`.

Im frischen Klon führst du die folgenden Befehle aus. Ersetze den Beispielpfad durch den absoluten Pfad zum Sicherungsordner. Prüfe eigene Einstellungen in der gesicherten `.env` vor einer Übernahme.

```sh
(
  set -eu
  quelle="/pfad/zur/sicherung"
  git switch --detach "$(cat "$quelle/commit.txt")"
  cp -R "$quelle/.secrets" "$quelle/.admin-passwort.txt" "$quelle/rewards.json" .
  export TWIST_PROJECT=twist-probe TWIST_BIND=127.0.0.1
  docker compose -p "$TWIST_PROJECT" -f compose.games.yaml run --rm --no-deps -T keys \
    tar -xzf - -C /keys < "$quelle/daten.tar.gz"
  ./games.sh
)
```

Prüfe in der Verwaltung einige Spielstände und offene Belohnungen. Die Probe läuft nur auf dem Testrechner. Für weitere Befehle dort gelten wieder `TWIST_PROJECT=twist-probe` und `TWIST_BIND=127.0.0.1`. Bei alten Sicherungen ohne `commit.txt` musst du die passende Version selbst auswählen. Eigene lokale Codeänderungen sind im Archiv nicht enthalten.

### Aktualisieren

Nach einer erfolgreichen Sicherung prüfe im Projektordner mit `git status --short`, ob lokale Änderungen vorliegen. Bewahre eigene Anpassungen separat auf. Plane das Update zwischen zwei Partien ein. Die Dienste starten dabei neu.

**Beim Wechsel von Hirnschmalz zu MühlenMischmasch** muss der alte Dienst vor dem Abruf der neuen Dateien angehalten werden. Der folgende Ablauf prüft das automatisch. Er setzt ein sauberes Git-Arbeitsverzeichnis und den bisherigen Projektnamen voraus.

```sh
(
  set -eu
  projekt="${TWIST_PROJECT:-twist-games}"
  dienste=$(docker compose -p "$projekt" -f compose.games.yaml config --services)
  if printf '%s\n' "$dienste" | grep -qx hirn; then
    docker compose -p "$projekt" -f compose.games.yaml stop hirn
  fi
  git pull --ff-only
  ./games.sh update
)
```

Die Prüfung am Ende sollte für alle elf Spiele `OK` melden. MühlenMischmasch nutzt Port 8109 und ein eigenes Volume. Der alte Container `hirn` kann als verwaist gemeldet werden. Er bleibt angehalten und sein Datenträger bleibt erhalten. Bei der nächsten Sicherung sind nur noch die aktuell eingebundenen Volumes enthalten. Bewahre deshalb die Sicherung vor dem Wechsel auf.

Mit `./games.sh stop` hältst du die Sammlung an. **Kein `down -v` auf einer bestehenden Installation verwenden.** Dieser Befehl entfernt die Datenträger.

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

## Fehlersuche

| Problem | Zuerst prüfen |
| --- | --- |
| Die Zentrale läuft, ein Spiel öffnet sich nicht | Mit `./games.sh status` den Dienst prüfen. Anschließend `./games.sh check` und bei Bedarf `./games.sh logs` ausführen. Die Spielkarten öffnen eigene Ports. |
| Das zweite Handy sieht keinen Tisch | Den wartenden Tisch auf dem ersten Gerät im Vordergrund lassen. Beide Geräte müssen den Spielserver erreichen. Prüfen, ob ein zweiter Platz frei ist. Alternativ einen Einladungslink teilen. |
| Das Handy findet den Rechner nicht | WLAN-Adresse des Rechners verwenden. Bei `TWIST_BIND=127.0.0.1` ist nur lokaler Zugriff möglich. Im Gastnetz kann die Kommunikation zwischen Geräten gesperrt sein. |
| Docker meldet `all predefined address pools have been fully subnetted` | Docker findet kein freies Netz mehr. Wähle für die neue Sammlung ein [eigenes freies Subnetz](#eigenes-docker-netz). |
| Futterpunkte fehlen | Im selben Browser unter demselben Host ein Tier öffnen. Cookies und Website-Daten behalten. In **Punkte & Boni** Umrechnung und Intervall prüfen. |
| Nach einem Update fehlen Spielstände | Den bisherigen Compose-Projektnamen und die Volumes mit `docker compose ls` und `docker volume ls` vergleichen. Im Browser die bisherige Adresse und das bisherige Profil wählen. |
| Das Setup meldet fehlende oder unpassende Schlüssel | Spielvolume und Tiervolume mit der gemeinsamen Sicherung abgleichen. Keine Schlüssel von Hand ersetzen. |

### Eigenes Docker-Netz

Bei ausgeschöpften Adressbereichen prüfe mit `docker network ls` und `docker network inspect NETZNAME` die belegten Netze. Vergleiche sie auch mit deinen LAN- und VPN-Adressen. Verwende den Beispielbereich nur, wenn er sich mit keinem dieser Netze überschneidet.

```sh
export TWIST_SUBNET=10.240.15.0/28
./games.sh
```

Das Skript bindet dann [compose.network.yaml](../compose.network.yaml) ein. Behalte den Wert in jeder neuen Shell bei. Bei direkten Compose-Befehlen, etwa für die Wiederherstellung auf einem neuen Rechner, ergänze nach `-f compose.games.yaml` auch `-f compose.network.yaml`. Die Handyadresse bleibt die WLAN-Adresse des Rechners.

## Projektaufbau

| Pfad | Inhalt |
| --- | --- |
| [Projektwurzel](../) | Sudoku Twist mit Spiel, Adminseite und bisheriger Compose-Datei |
| [apps/hub](../apps/hub) | Katalog, gemeinsame Anmeldung und Weiterleitung erlaubter Admin-Aktionen |
| [apps/knueppel](../apps/knueppel) | Würfelspiel, Bot, Tischverlauf und WLAN-Einladungen |
| [apps/blocksport](../apps/blocksport) | Spielfeld, Steuerung und Bestenliste |
| [apps/boards](../apps/boards) | Gemeinsamer Spielserver für Alien, quadro4quatschi, Flottenfunk, Bruno, Paaradies und MühlenMischmasch mit getrennten Volumes |
| [apps/pets](../apps/pets) | Ponygotchi, KotZi und SQLite-Futterkonto |
| [shared](../shared) und [cleanup.js](../cleanup.js) | QR-Codes, Futterbelege und Papierkorb |
| [scripts](../scripts) | Ersteinrichtung der Schlüssel und Verbindungstest |

Die separate [Compose-Datei für MühlenMischmasch](../compose.muehle.yaml) nutzt einen eigenen Datenträger und setzt die Passwortdatei `.secrets/muehle` voraus. Die gemeinsame Zentrale und die Schlüssel für Futterpunkte müssen bei getrenntem Betrieb gesondert eingerichtet werden. Für die vollständige Sammlung genügt `./games.sh`.

Zum Entwickeln genügt Node.js 24. `node --test` prüft die Spielregeln und die Server mit temporären Daten. Die Zentrale erreicht ihre Spielserver im Compose-Netz über die Dienstnamen. Sie greift nicht direkt auf die Spielvolumes zu.
