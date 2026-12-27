<p align="center">
  <img src="apps/hub/public/icon.svg" width="76" alt="">
</p>
<h1 align="center">Game-Zentrale</h1>
<p align="center">
  <strong>Zwei Handys, ein WLAN und noch eine Runde?</strong><br>
  Elf Spiele im Browser. Sieben davon könnt ihr zu zweit oder gegen einen Bot spielen.
</p>
<p align="center">
  <a href="https://github.com/loserat/game-zentrale/actions/workflows/test.yml"><img src="https://github.com/loserat/game-zentrale/actions/workflows/test.yml/badge.svg?branch=main" alt="Tests und Docker-Start"></a>
</p>

<p align="center">
  <a href="#schnellstart">Schnellstart</a> ·
  <a href="#spiele">Spiele entdecken</a> ·
  <a href="docs/spiele.md">Spielregeln</a> ·
  <a href="#adminbereich">Verwaltung</a> ·
  <a href="CHANGELOG.md">Was ist neu?</a>
</p>

[![Die Game-Zentrale mit allen elf Spielen. Zur Spielauswahl mit Regeln und Tipps](docs/screenshots/zentrale.png)](docs/spiele.md)

Schickt eure Aliens um die Wette ins Ziel, fordert euch bei Mühle heraus oder löst in Ruhe ein Sudoku. Und wenn die letzte Runde gespielt ist, könnt ihr von euren Futterpunkten noch ein paar Karotten fürs Pony mitbringen.

Die Game-Zentrale läuft auf eurem eigenen Rechner. Auf den Handys braucht ihr nur den Browser. Eure Spielstände bleiben bei euch.

## Schnellstart

Für eine neue Installation brauchst du **Docker mit aktuellem Compose**, Git, OpenSSL und eine POSIX-Shell, etwa das Terminal unter macOS oder Linux. Starte Docker und führe diese drei Befehle aus.

```sh
git clone https://github.com/loserat/game-zentrale.git
cd game-zentrale
./games.sh
```

Sobald die Spiele `OK` melden, öffne **[die Game-Zentrale am Rechner](http://localhost:8100)**. Lass den Rechner beim Spielen eingeschaltet.

### Die erste Partie auf zwei Handys

1. **Beide** öffnen im selben WLAN `http://<IP-des-Rechners>:8100`. Setzt die WLAN-Adresse aus den Netzwerkeinstellungen des Rechners ein. Auf dem Handy würde `localhost` auf das Handy selbst zeigen.
2. **Handy 1** öffnet [Alien ärgert sich](docs/spiele.md#alien-ärgert-sich). Gib deinen Namen ein, wähle für eine kurze Runde den **Mondring mit zwei Aliens** und eröffne einen Tisch. Lass ihn geöffnet.
3. **Handy 2** tippt in der Zentrale unter **Offene Tische** auf **Beitreten** und bestätigt den eigenen Namen. Schon kann es losgehen. Link, QR-Code und Tischcode funktionieren ebenfalls.

Für eine Pause könnt ihr die Seite schließen. Öffnet die Partie später auf jedem Gerät wieder [im selben Browser unter derselben Adresse](docs/spiele.md#am-zweiten-handy-mitspielen).

> [!IMPORTANT]
> Die Spiele nutzen HTTP auf den Ports 8098 bis 8107 und 8109. Verwendet die Sammlung nur im vertrauten Heimnetz und gebt keine Ports ins Internet frei. Für einen Start nur auf dem Rechner genügt `TWIST_BIND=127.0.0.1 ./games.sh`.

> [!TIP]
> **Schon installiert?** Hier geht es zum [Update mit Sicherung](docs/sammlung.md#sichern-und-aktualisieren). Wer bereits Sudoku Twist einzeln betreibt, kann [dabei bleiben](docs/betrieb.md) oder [die Spielstände übernehmen](docs/sammlung.md#bestehendes-sudoku-übernehmen).

## Spiele

<p align="center">
  <a href="docs/spiele.md#alien-ärgert-sich"><img src="docs/screenshots/alien.png" width="24%" alt="Alien ärgert sich auf dem Handy"></a>
  <a href="docs/spiele.md#mühlenmischmasch"><img src="docs/screenshots/muehle.png" width="24%" alt="MühlenMischmasch mit Sternen und Rauten"></a>
  <a href="docs/spiele.md#knüppel"><img src="docs/screenshots/knueppel.png" width="24%" alt="Knüppel mit gehaltenen Würfeln und grünem Wertungsvorschlag"></a>
  <a href="docs/spiele.md#kotzi"><img src="docs/screenshots/kotzi.png" width="24%" alt="Die Katze Mochi in KotZi"></a>
</p>

Tippt auf einen **Spielnamen** für Regeln und Tipps. Der **Port** öffnet das Spiel direkt auf dem Rechner, auf dem Docker läuft. Am Handy nutzt ihr die Spielkarten in der Zentrale.

### Zu zweit oder gegen einen Bot

| Spiel | Was ist euer nächster Zug? | Bot | Port |
| --- | --- | --- | --- |
| [Alien ärgert sich](docs/spiele.md#alien-ärgert-sich) | Wählt eine von drei Flugbahnen und bringt ein bis fünf Aliens pro Seite passgenau ins Ziel. | Novi | [8103](http://localhost:8103) |
| [MühlenMischmasch](docs/spiele.md#mühlenmischmasch) | Schließt Mühlen und blockiert die Gegenseite. Milla spielt in drei Stärken. | Milla | [8109](http://localhost:8109) |
| [Knüppel](docs/spiele.md#knüppel) | Haltet die besten Würfel und setzt euren Glücksstern in einer der 13 Runden ein. | Pip | [8099](http://localhost:8099) |
| [Bruno](docs/spiele.md#bruno) | Legt passende Farben, Zahlen oder ein Bären-Doppel. Wer zuerst die Hand leer hat, gewinnt. | Momo | [8106](http://localhost:8106) |
| [Flottenfunk](docs/spiele.md#flottenfunk) | Versteckt eure Flotte, ortet Schiffe mit Sonar und schaut euch die Partie im Logbuch noch einmal an. | Boje | [8105](http://localhost:8105) |
| [quadro4quatschi](docs/spiele.md#quadro4quatschi) | Bringt vier Meerestiere in eine Reihe. Auch die Diagonale zählt. | Blubb | [8104](http://localhost:8104) |
| [Paaradies](docs/spiele.md#paaradies) | Findet Paare in fünf Motivwelten auf 6 bis 64 Feldern. Geh auch solo auf Rekordjagd. | Pico | [8107](http://localhost:8107) |

### Solo spielen und Tiere versorgen

| Spiel | Was dich erwartet | Port |
| --- | --- | --- |
| [Sudoku Twist](docs/spiele.md#sudoku-twist) | Löse das Rätsel mit Zahlen oder Farben. Für eine besondere Herausforderung lässt du das Feld rotieren. | [8098](http://localhost:8098) |
| [Blocksport](docs/spiele.md#blocksport) | Räume Reihen und Farbgruppen ab und löse mit einem Stein mehrere Kettenreaktionen aus. | [8101](http://localhost:8101) |
| [Ponygotchi](docs/spiele.md#ponygotchi) | Gib deinem Pony einen Namen, füttere es und übe den Hufgruß. | [8102](http://localhost:8102) |
| [KotZi](docs/spiele.md#kotzi) | Wähle das Fell deiner Katze, spiele mit dem Wollknäuel und bring ihr Pfötchengeben bei. | [8102/kotzi/](http://localhost:8102/kotzi/) |

### Was bringt ein Sieg dem Pony?

Ein Sieg bei **Alien ärgert sich** bringt in der Grundeinstellung **30 Futterpunkte**. Öffne im selben Browser über dieselbe Adresse den Futterladen. Dafür bekommst du drei Karotten fürs Pony oder zwei Fische für die Katze. Grundfutter gibt es immer gratis.

Pony und Katze teilen sich dein persönliches Futterkonto. Jedes Tier hat seinen eigenen Futterkorb. Über **Teilen** könnt ihr dasselbe Tier gemeinsam versorgen. Füttern, Streicheln und Spielen am selben Tag verlängern die Pflegeserie. Unter **Freundschaft** lernt euer Tier Tricks, die euch die tägliche Pflege erleichtern.

[Alle Futterpunkte und Rundenboni](docs/sammlung.md#futterpunkte) · [Pflegeserien und Tricks](docs/sammlung.md#freundschaft-und-tricks)

### Was lässt sich bei Sudoku einlösen?

Das Sudoku-Guthaben ist getrennt von den Futterpunkten. Vereinbart eigene Belohnungen, zum Beispiel einen Filmabend mit Wunschfilm. Beim Einlösen wird der Preis einmal abgezogen. Der Admin hat 24 Stunden, um den Wunsch zu erfüllen. Im Geschenk bestätigst du den Erhalt. Im [Jahresrückblick](docs/spiel.md#jahresrückblick) seht ihr, welche Wünsche besonders beliebt waren.

## Adminbereich

Öffne **[die gemeinsame Verwaltung](http://localhost:8100/admin)**. Das Startskript erstellt das Passwort einmalig. Mit `cat .secrets/zentrale` kannst du es in einem privaten Terminal nachsehen.

| Ich möchte … | Hier geht’s weiter |
| --- | --- |
| Einen Tisch oder Spielstand ansehen | Spiel auswählen und Tisch, Profil oder Tier öffnen. Bei Sudoku sieht der Admin das Feld samt Notizen live und bei einer Pause den zuletzt gespeicherten Stand. Informiere alle Mitspielenden vorab. |
| Eine Belohnung abschließen | **Übersicht → Als erfüllt melden → Bestätigung anfragen**. Im Sudoku-Geschenk wählt die Person **Ja, erhalten** oder **Noch nicht**. |
| Wartezeiten oder Limits festlegen | **Sudoku Twist → Belohnungen → Einlöselimits**. Die Grenzen gelten pro Profil für alle Prämien zusammen. Anfangs ist alles unbegrenzt. |
| Ein Jahr auswerten | **Sudoku Twist → Belohnungen → Jahresrückblick** zeigt Einlösungen und Erfüllungszeiten für einzelne oder alle Profile. |
| Punkte anpassen | **Punkte & Boni** für Futterpunkte und Serien. **Sudoku Twist → Drehbonus** für den Bonus je Treffer, anfangs 10 Punkte. |
| Alte Einträge entfernen | **Aufräumen** filtert nach Inaktivität und leeren Gastprofilen. Aus dem Papierkorb kannst du Einträge zurückholen. |

[Verwaltung, Datenschutz und Rechenbeispiele](docs/sammlung.md#verwaltung-und-datenschutz)

## Betrieb und Entwicklung

| Befehl | Wirkung |
| --- | --- |
| `./games.sh status` | Zustand der Dienste anzeigen |
| `./games.sh check` | Alle elf Spiele und ihre Admin-Verbindungen prüfen |
| `./games.sh logs` | Letzte Servermeldungen anzeigen |
| `./games.sh stop` | Sammlung anhalten und Spielstände behalten |
| `./games.sh update` | Nach dem Aktualisieren der Dateien die Dienste neu erstellen |
| `node --test` | Mit Node.js 24 die Tests mit isolierten Daten ausführen |

Die Server nutzen integrierte Node.js-Module. Die Oberflächen bestehen aus HTML, CSS, JavaScript und lokalen Grafiken. [GitHub Actions](.github/workflows/test.yml) prüft die Spielregeln, die Verwaltung und beide Docker-Startvarianten. Die Bilder zeigen Testpartien mit erfundenen Profilen.

[Projektaufbau](docs/sammlung.md#projektaufbau) · [Sicherung und Wiederherstellung](docs/sammlung.md#sichern-und-aktualisieren) · [Fehlersuche](docs/sammlung.md#fehlersuche) · [Drittanbieter](THIRD_PARTY.md)
