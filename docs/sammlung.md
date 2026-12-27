[← Game-Zentrale](../README.md)

# Sammlung im Heimnetz betreiben

[Installation](#installation) · [Zusammen spielen](#zusammen-spielen) · [Hirnschmalz](#hirnschmalz) · [Futterpunkte](#futterpunkte) · [Tierpflege](#freundschaft-und-tricks) · [Verwaltung](#verwaltung-und-datenschutz) · [Sicherung](#sichern-und-aktualisieren) · [Fehlersuche](#fehlersuche) · [Projektaufbau](#projektaufbau)

## Installation

Starte im Projektordner `./games.sh`. Das Skript benötigt eine POSIX-Shell, OpenSSL, Docker mit aktuellem Compose und beim ersten Start Zugriff auf das Image `node:24-alpine`. Es legt getrennte Passwörter an, startet die Dienste und meldet für jedes erreichbare Spiel `OK`. Der einmalige Dienst `keys` darf danach mit Status 0 beendet sein.

Die [Spielanleitungen](spiele.md) erklären die Bedienung für alle elf Spiele. Für die Sammlung verwendet das Skript [compose.games.yaml](../compose.games.yaml) mit dem Projektnamen `twist-games`. Das bisherige `docker compose up -d` startet weiterhin nur die [Sudoku-Einzelinstallation](betrieb.md). Beide Varianten verwenden standardmäßig Port 8098. Betreibe sie auf demselben Rechner nur mit getrennten Ports und Datenträgern.

### Zugriff und Einladungen

Öffne am besten bereits am Rechner die WLAN-Adresse statt `localhost`. Auf dem Handy bezeichnet `localhost` das Handy selbst. Prüfe bei Problemen, ob der Rechner wach ist, die Geräte im selben Netzwerk sind und die Firewall die Ports 8098 bis 8108 im Heimnetz erlaubt.

| Einstellung | Beispiel | Wofür |
| --- | --- | --- |
| `TWIST_BIND` | `127.0.0.1` | Zugriff auf den Rechner beschränken. Ohne Angabe bindet Docker alle IPv4-Schnittstellen. |
| `TWIST_LAN_IP` | `192.0.2.10` | Durch die eigene WLAN-IPv4 ersetzen. Damit funktionieren Einladungen auch beim Öffnen über localhost. |
| `TWIST_PROJECT` | `twist-games` | Name des Docker-Projekts. Ein neuer Name ergibt neue Volumes. |
| `TWIST_SUBNET` | `10.240.15.0/28` | Optional für erschöpfte Docker-Adresspools. Nur ein freies privates Netz ohne Überschneidungen verwenden. |

Exportiere abweichende Werte vor den Befehlen in derselben Shell. Verwende bei jedem Start dieselben Einstellungen.

## Zusammen spielen

Bei Knüppel, Alien ärgert sich, quadro4quatschi, Flottenfunk, Bruno, Paaradies und Hirnschmalz zeigt die Game-Zentrale oben **Offene Tische**, sobald jemand im WLAN auf einen Mitspieler wartet. Lasst den Tisch auf dem ersten Gerät geöffnet. Tippt auf dem zweiten Gerät beim gewünschten Spiel auf **Beitreten** und bestätigt euren Namen. Auch im Spiel lässt sich ein freier Platz direkt auswählen.

Wer die Zentrale oder das Spiel erreichen kann, sieht bei offenen Tischen den Namen des Gastgebers und kann den freien Platz belegen. Die Liste aktualisiert sich automatisch. Nach dem Beitritt oder kurz nachdem der Gastgeber den Tab verlassen hat, verschwindet der Eintrag. Bestehende Plätze bleiben an den jeweiligen Browser gebunden.

Die Zentrale braucht nur ihr eigenes Passwort aus `.secrets/zentrale`. Die internen Spielzugänge liegen in den anderen Dateien unter `.secrets/` und für Sudoku in `.admin-passwort.txt`. Das Setup behält vorhandene Dateien. Teile nur Einladungslinks mit Mitspielenden. Wer den privaten Link eines Tiers hat, kann es auch umbenennen. Bei einem Tisch ist der persönliche Zugang zum gespeicherten Platz vom gemeinsamen Tischcode getrennt.

## Hirnschmalz

Öffne **Hirnschmalz** auf Port 8108 und gib deinen Namen ein. Am Handy findest du unter **Spielmodus** die Varianten für eine oder zwei Personen. Unter **Ein Spiel** tippst du auf eine Kachel. Unter **Mein Mix** schaltest du jedes Spiel einzeln ein oder aus. Mit **Alle wählen** markierst du alle zehn. Dein Browser merkt sich das Einzelspiel und den Mix getrennt.

Die Zeile über dem gelben Startknopf öffnet **Spielregeln & Tempo**. Dort stellst du Schwierigkeit, Aufgabenzahl, Zeitlimit und Merkzeit ein. Die automatische Anpassung erhöht die Stufe nach zwei gemeinsamen Erfolgen und senkt sie bei einer komplett falschen Aufgabe. Neue Solorunden und Spiele gegen Pip beginnen direkt mit dem Startknopf. Über **Meine Spiele** neben dem Namen kannst du offene Runden fortsetzen oder Ergebnisse ansehen.

| Bereich | Minispiele |
| --- | --- |
| Gedächtnis | Blitzmerker, Wo war was? |
| Rechnen | Rechenrakete, Zahlenwaage |
| Wahrnehmung | Aus der Reihe, Farbenchaos |
| Logik | Zahlenzug, Musterwerk |
| Reaktion | Pfeilwechsel, Blitzfang |

Im **Tagesmix** gibt es jeden Tag in Berlin fünf gemeinsame Aufgaben, eine je Kategorie. Im **Marathon** hast du ein, drei oder fünf Leben für bis zu 100 Aufgaben. Im **Training** oder **gegen Pip** kannst du auch ohne Zeitlimit spielen. Jede richtige Antwort zählt je nach Stufe 100, 125 oder 150 Punkte. Mit Zeitlimit bringt Tempo bis zu 50 zusätzliche Punkte.

Für **Duell**, **Best of 5** oder **Team** einen Tisch eröffnen und auf dem zweiten Gerät über **Offene Tische** beitreten. Beide müssen vor jeder Aufgabe bereit sein. Die Auflösung folgt nach beiden Antworten oder bei Zeitablauf. Im Duell gewinnt die höhere Punktzahl. Bei Best of 5 gewinnt die richtige Antwort, bei zwei richtigen Antworten mit Zeitlimit entscheidet die Geschwindigkeit. Drei gewonnene Aufgaben beenden das Spiel vorzeitig. Im Team braucht ihr mindestens 70 Prozent richtige Antworten.

Die Tische liegen auf dem Spielserver. Browser und Gerät speichern den persönlichen Zugang sowie unter dem gewählten Namen die letzten 1.000 Rundenergebnisse. Die Statistik zeigt Spielleistungen über 7, 30 oder 90 Tage. Die Uhr einer laufenden Aufgabe läuft beim Tabwechsel weiter.

## Futterpunkte

Unter **Verwaltung → Punkte & Boni** kannst du für jedes Spiel die Standardwerte unten ändern. Lege für Punktespiele die Umrechnung fest, für Duelle den Wert je Ergebnis und für jedes Spiel zusätzliche FP pro Abschluss. Eine Auszahlung von 0 FP deaktiviert den jeweiligen Teil. Bei den Tieren sind die Tageswerte und ein zusätzlicher Bonus für aufeinanderfolgende Pflegetage einstellbar.

Der Rundenbonus beträgt zunächst 5 FP für jede zehnte abgeschlossene Partie pro Spiel und Futterkonto. Seit der Umstellung zählen gelöste Sudokus, beendete Blocksport-Runden und abgeschlossene Partien am Server, auch an verschiedenen Tischen und gegen Bots. Ältere Abschlüsse zählen nicht zur Serie. Eine Revanche zählt erst bei ihrem Abschluss. Den Stand findest du im **Futterladen → Wie sammle ich Punkte?**.

Es gilt die Einstellung bei Eingang des Belegs im Futterkonto. Bereits verbuchte Punkte bleiben erhalten. Bei einer Änderung des Intervalls läuft der Zähler weiter. Wenn du bei 12 Partien auf einen Bonus alle 5 Partien wechselst, folgt der nächste Bonus bei Partie 15. Die Spielwertung und das Sudoku-Guthaben für Belohnungen bleiben getrennt.

| Quelle | Gutschrift |
| --- | --- |
| Sudoku Twist | 1 pro 10 Punkte |
| Hirnschmalz | 2 pro Runde, 8 extra für Sieg oder Teamziel, 5 für einen neuen Rekordschnitt nach der ersten Wertung |
| Knüppel | 1 pro 5 Punkte am Servertisch, auch gegen den Bot |
| Blocksport | 1 pro 50 gesammelte Punkte |
| Alien ärgert sich | 30 für einen Sieg, 10 für eine Niederlage |
| quadro4quatschi | 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |
| Flottenfunk | 30 für einen Sieg, 10 für eine Niederlage |
| Paaradies | Solo 1 pro Paar bei Abschluss, im Duell 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |
| Bruno | 30 für einen Sieg, 20 bei Gleichstand, 10 für eine Niederlage |

Für Hirnschmalz zählt ein vollständiger Durchlauf mit mindestens einer abgegebenen Antwort als Partie. Der Tagesmix bringt einmal pro Tag 8 weitere FP. Für eine Serie gibt es an jedem siebten Tag 25 FP zusätzlich und an jedem 30. Tag stattdessen 100 FP. Das Tageslimit für Hirnschmalz liegt bei 150 FP. Für den Tagesbonus öffne am gleichen Tag ein Tier. Der Tagesbonus zählt je Futterkonto, die Spieltage im lokalen Profil zählen auch freie Trainings.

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
| Eine Prämie erfüllen | In **Übersicht** die offene Einlösung und die Restzeit prüfen. Nach dem Erfüllen als erledigt markieren. Das Guthaben wurde bereits beim Einlösen reduziert. |
| Sudoku-Prämien oder Drehbonus ändern | Unter **Sudoku Twist** den Katalog oder **Drehbonus** öffnen. 0 Punkte deaktivieren den Bonus. Ein Limit von 0 bedeutet unbegrenzt. Bereits verdiente Drehboni bleiben erhalten. |
| Futterpunkte ändern | Unter **Punkte & Boni** das Spiel wählen, die Vorschau prüfen und speichern. Für 5 zusätzliche FP nach jeweils 10 Spielen das Intervall auf 10 und den Bonus auf 5 setzen. |
| Spielstand zurückholen | Unter **Sudoku Twist** das Profil und die Sicherung prüfen, dann **Laden** wählen. Die App sichert den aktuellen Stand zuvor. |
| Tisch prüfen | Das Spiel wählen und den Tisch öffnen. Bei Bruno bleiben Handkarten privat. Bei Flottenfunk sind versteckte Positionen und Sonarwerte ausgenommen. Bei Hirnschmalz zeigt die Übersicht Fortschritt, Treffer und Punkte. |
| Tierpflege prüfen | Unter **Ponygotchi** oder **KotZi** ein Tier wählen. Die Detailansicht zeigt die heutigen Aufgaben, die Serie und gelernte Tricks. |

Die Verwaltung zeigt auch private Spiele im Heimnetz. Informiere Mitspielende vorab über die sichtbaren Namen, Spielverläufe und die automatische Sudoku-Liveansicht einschließlich Notizen. Bei einer Pause oder einem Tabwechsel sieht der Admin den zuletzt gespeicherten Stand. Beim Einlösen einer Sudoku-Belohnung beginnt eine Frist von 24 Stunden. Auch nach Ablauf bleibt die Aufgabe offen, bis sie als erledigt markiert wird.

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

Für eine Wiederherstellungsprobe einen frischen Klon, einen eigenen Projektnamen und leere Volumes verwenden. Kopiere die Konfigurationsdateien aus der Sicherung in den Klon. Entpacke das Archiv vor dem ersten Start mit `docker compose -p twist-probe -f compose.games.yaml run --rm --no-deps -T keys tar -xzf - -C /keys < daten.tar.gz`. Starte auf einem getrennten Rechner oder bei freien Ports mit `TWIST_PROJECT=twist-probe ./games.sh`.

### Aktualisieren

Nach einer erfolgreichen Sicherung prüfe im Projektordner mit `git status --short`, ob lokale Änderungen vorliegen. Bewahre eigene Anpassungen separat auf. Bei sauberem Arbeitsverzeichnis führe `git pull --ff-only` und dann `./games.sh update` mit dem bisherigen Projektnamen aus. Dabei starten die Dienste neu. Mit `./games.sh stop` hältst du sie an. **Kein `down -v` auf einer bestehenden Installation verwenden.** Dieser Befehl entfernt die Datenträger.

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
| Futterpunkte fehlen | Im selben Browser unter demselben Host ein Tier öffnen. Cookies und Website-Daten behalten. In **Punkte & Boni** Umrechnung, Intervall und bei Hirnschmalz das Tageslimit prüfen. |
| Nach einem Update fehlen Spielstände | Den bisherigen Compose-Projektnamen und die Volumes mit `docker compose ls` und `docker volume ls` vergleichen. Im Browser die bisherige Adresse und das bisherige Profil wählen. |
| Das Setup meldet fehlende oder unpassende Schlüssel | Spielvolume und Tiervolume mit der gemeinsamen Sicherung abgleichen. Keine Schlüssel von Hand ersetzen. |

## Projektaufbau

| Pfad | Inhalt |
| --- | --- |
| [Projektwurzel](../) | Sudoku Twist mit Spiel, Adminseite und bisheriger Compose-Datei |
| [apps/hirnschmalz](../apps/hirnschmalz) | Eigene App mit Aufgabengenerator, synchronen Runden, Pip und lokalem Trainingsprofil |
| [apps/hub](../apps/hub) | Katalog, gemeinsame Anmeldung und Weiterleitung erlaubter Admin-Aktionen |
| [apps/knueppel](../apps/knueppel) | Würfelspiel, Bot, Tischverlauf und WLAN-Einladungen |
| [apps/blocksport](../apps/blocksport) | Spielfeld, Steuerung und Bestenliste |
| [apps/boards](../apps/boards) | Gemeinsamer Spielserver für Alien, quadro4quatschi, Flottenfunk, Bruno und Paaradies mit getrennten Volumes |
| [apps/pets](../apps/pets) | Ponygotchi, KotZi und SQLite-Futterkonto |
| [shared](../shared) und [cleanup.js](../cleanup.js) | QR-Codes, Futterbelege und Papierkorb |
| [scripts](../scripts) | Ersteinrichtung der Schlüssel und Verbindungstest |

Die [separate Compose-Datei für Hirnschmalz](../compose.hirnschmalz.yaml) ist für getrennt betriebene Installationen vorgesehen. Sie nutzt einen eigenen Datenträger und setzt die Passwortdatei `.secrets/hirn` voraus. Sie richtet weder die gemeinsame Zentrale noch das Schlüsselpaar für Futterpunkte ein. Bei der vollständigen Sammlung läuft Hirnschmalz bereits über `./games.sh`.

Zum Entwickeln genügt Node.js 24. `node --test` prüft die Spielregeln und die Server mit temporären Daten. Die Zentrale erreicht ihre Spielserver im Compose-Netz über die Dienstnamen. Sie greift nicht direkt auf die Spielvolumes zu.
