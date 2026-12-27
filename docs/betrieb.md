[← Schnellstart](../README.md#schnellstart) · [Spielanleitung](spiel.md)

# Sudoku Twist als Einzelinstallation

Für die gesamte Sammlung gilt die [Betriebsanleitung zur Game-Zentrale](sammlung.md). Hier geht es um den ursprünglichen Sudoku-Dienst.

```sh
./setup.sh
docker compose up -d
```

### Bestehende Einzelinstallation aktualisieren

Erstelle zuerst eine [Sicherung](#eine-unabhängige-sicherung-erstellen). Aktualisiere das gesamte Projekt im bisherigen Ordner und behalte den bisherigen Compose-Projektnamen sowie deine Einstellungen bei. Der Jahresrückblick nutzt [jahresblick.js](../apps/hub/public/jahresblick.js) und [jahresblick.css](../apps/hub/public/jahresblick.css) aus der gemeinsamen Oberfläche. Beide Dateien werden auch in der Einzelinstallation direkt eingebunden.

Bei einem sauberen Git-Arbeitsverzeichnis genügen `git pull --ff-only`, `./setup.sh` und `docker compose up -d --force-recreate`. Dabei startet Sudoku kurz neu. Öffne anschließend **Statistik → Jahresrückblick · Belohnungen** im Spiel.

## Mit dem Handy oder Tablet verbinden

1. Starte die App wie oben beschrieben. Prüfe auf dem Rechner mit Docker, ob [das Spiel](http://localhost:8098) öffnet.
2. Suche die lokale IP-Adresse des Rechners in den Netzwerkeinstellungen oder in der Geräteliste des Routers.
3. Verbinde das Handy mit demselben Heimnetz. Ersetze in `http://<IP-des-Rechners>:8098` den Platzhalter samt Klammern durch die Adresse. Auf dem Handy bezeichnet `localhost` das Handy selbst.
4. Speichere die Adresse als Lesezeichen. Eine feste Adresszuweisung im Router hilft, sie auch nach einem Neustart beizubehalten.

Falls die Seite nur am Rechner lädt, prüfe, ob er wach ist, ob die Firewall den Port im Heimnetz erlaubt und ob das Gast-WLAN Verbindungen zwischen Geräten trennt.

### Nur auf diesem Rechner spielen

Trage für einen dauerhaften lokalen Betrieb folgende Zeile in die Datei `.env` im Projektordner ein. Behalte vorhandene andere Einträge bei.

```dotenv
SUDOKU_LISTEN=127.0.0.1:8098
```

Wende die Änderung mit `docker compose up -d` an. Für einen anderen Port im Heimnetz kannst du z. B. `SUDOKU_LISTEN=8099` setzen. Sichere vor einem Adresswechsel den persönlichen Code.

## Mit dem eigenen Spielstand umziehen

Der Browser hält den aktuellen Stand lokal und sendet Änderungen an den Server. **Spielstand gesichert** bestätigt die Serverkopie. Steht dort **Auf diesem Gerät gespeichert**, behalte die Seite geöffnet und prüfe die Verbindung. Verwende möglichst denselben Browser, dasselbe Browserprofil und dieselbe Adresse. Private Tabs oder gelöschte Website-Daten können die Zuordnung verlieren.

1. Öffne auf dem alten Gerät **Einstellungen → Spielstand & Wiederherstellung → Code anzeigen**. Verwahre den Code wie ein Passwort. Wer ihn kennt, kann auf die Partie zugreifen.
2. Öffne auf dem neuen Gerät dieselbe Installation. Gib dort unter **Spielstand & Wiederherstellung** den Code ein und tippe auf **Sicherung prüfen**.
3. Vergleiche Zeit und Punkte, bevor du **Kopie übernehmen** wählst. Die Kopie ersetzt die Partie im Zielbrowser und bekommt einen eigenen Code. Bewahre diesen neuen Code auf.

Die ursprüngliche Sicherung bleibt erhalten. Beide Profile spielen anschließend unabhängig weiter. Ein Anzeigename allein stellt keine Partie wieder her.

## Adminbereich

Öffne [den Adminbereich](http://localhost:8098/admin) auf dem Rechner. Das Setup legt das zufällige Passwort einmalig an. Zeige es nur in einem privaten Terminal mit `cat .admin-passwort.txt` an. Die Sitzung läuft nach acht Stunden ab und endet auch bei der Abmeldung oder einem Serverneustart.

| Funktion | Wirkung |
| --- | --- |
| Spieler | Zeigt Name oder Gastprofil, Status, Fortschritt, Zeit, Statistiken und Punkte. Für ältere Gäste den Filter **Alle inkl. Gäste** wählen. |
| Live-Ansicht | Zeigt während des Spiels das Feld samt Notizen. Bei Pause und Tabwechsel bleibt der letzte gespeicherte Stand sichtbar. |
| Drehbonus | Unter **Sudoku Twist → Drehbonus** für alle Profile einstellen. 0 bis 1.000 Punkte pro Treffer, bei 0 ist der Bonus aus. Das Limit pro Rätsel liegt bei 0 bis 100.000 Punkten, 0 bedeutet unbegrenzt. Bereits verdiente Drehboni bleiben erhalten und zählen zum Limit. |
| Bonuspunkte | Legt vor der Gutschrift eine Sicherung an. Die Punkte zählen für Belohnungen. |
| Sicherungen | Du kannst einen Zwischenstand sichern und über **Laden** das Profil zurücksetzen. Der Server sichert den aktuellen Stand vorher separat. |
| Belohnungen | Eine Einlösung senkt das Guthaben sofort. Neue Preise gelten für künftige Einlösungen aller Profile. Über **Als erfüllt melden** fragst du die Bestätigung beim jeweiligen Profil an. Erst **Ja, erhalten** schließt den Vorgang ab, ohne weiteren Abzug. |
| Jahresrückblick | Über **Belohnungen → Jahresrückblick** das Kalenderjahr und das gewünschte Profil auswählen. **Alle Profile** fasst die gespeicherten Einlösungen zusammen. |
| Einlöselimits | Unter **Belohnungen → Einlöselimits** legst du pro Profil die Anzahl in den letzten 1 bis 8.760 Stunden, den Mindestabstand in Minuten und die maximale Zahl gleichzeitig offener Belohnungen fest. Jede Grenze startet bei 0 und ist damit aus. [Beispiel für die gemeinsame Verwaltung](sammlung.md#verwaltung-und-datenschutz) |

**Datenschutz im Heimnetz.** Die Live-Ansicht ist während einer aktiven Partie automatisch eingeschaltet. Informiere alle Mitspielenden darüber. Der Server speichert die vollständige Partie einschließlich Lösung und Notizen für die Wiederherstellung. Wer auf die Dateien des Servers zugreifen kann, kann diese Daten lesen. Auch der Belohnungskatalog ist für alle Mitspielenden sichtbar. Spielstände und Punkte entstehen im Browser. Die Rangliste ist für eine private Runde gedacht.

Die App verwendet HTTP ohne Transportverschlüsselung. Halte den Dienst im vertrauten Netzwerk. Teile weder Passwörter und Wiederherstellungscodes noch Sicherungsarchive oder Screenshots mit echten Profildaten öffentlich.

## Wo liegen die Daten?

| Ort | Inhalt |
| --- | --- |
| Browser | Aktuelle Partie und persönlicher Schlüssel in `localStorage`, zusätzlich eine Kopie des Schlüssels in IndexedDB |
| Docker-Volume `spielstaende` unter `/data` | Spielstände, Profilsicherungen in `sicherungen/`, Katalog in `belohnungen.json`, Einlöselimits in `einloeseregeln.json` und Drehbonus in `drehbonus.json` |
| `rewards.json` | Lokaler Startkatalog aus [rewards.example.json](../rewards.example.json). Ab der ersten Änderung im Dashboard hat der Katalog im Volume Vorrang. |
| `.admin-passwort.txt` | Lokales Passwort. Das Setup überschreibt eine vorhandene Datei nicht. |

`docker compose stop` pausiert die Installation und `docker compose start` startet sie wieder. **Vermeide `docker compose down -v`** bei einer bestehenden Installation. Dadurch kann das Volume mit sämtlichen Spielständen und Sicherungen gelöscht werden. Auch ein anderer Compose-Projektname kann zu einem neuen, leeren Volume führen.

## Eine unabhängige Sicherung erstellen

Die Sicherungen im Dashboard liegen auf demselben Datenträger wie das Spiel. Für eine zusätzliche Kopie sollten alle ihre Partie speichern und die Seite schließen. Folge diesen Schritten im Projektordner. Die App ist während des Exports kurz offline.

```sh
umask 077
mkdir -p backups
archiv="backups/spielstaende-$(date +%Y%m%d-%H%M%S).tar.gz"
docker compose stop spiel
docker compose run --rm --no-deps -T spiel tar -czf - -C /data . > "$archiv"
docker compose start spiel
tar -tzf "$archiv" > /dev/null && echo "Archiv lesbar"
```

Bewahre das geprüfte Archiv und die lokalen Konfigurationsdateien getrennt vom Rechner und geschützt auf. Das Archiv enthält die privaten Schlüssel in den Dateinamen.

### Sicherung in einer zweiten Installation testen

Verwende einen frischen Klon, einen **neuen, unbenutzten Projektnamen** und einen freien lokalen Port. Kopiere das eigene geprüfte Archiv als `backups/test.tar.gz` in den Klon. Bei Bedarf übernimm auch deine lokale `rewards.json`. Das Setup erzeugt ein eigenes Admin-Passwort.

```sh
./setup.sh
export SUDOKU_LISTEN=127.0.0.1:18098
docker compose -p twist-probe run --rm --no-deps -T spiel tar -xzf - -C /data < backups/test.tar.gz
docker compose -p twist-probe up -d
```

Prüfe unter [localhost:18098/admin](http://localhost:18098/admin) die Profile, Punkte und Sicherungen. Mit `docker compose -p twist-probe down` stoppst du die Probe und behältst deren Volume.
