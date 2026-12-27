# Game-Zentrale

**Elf Browserspiele fürs eigene WLAN.** Eröffnet einen Tisch auf zwei Handys, spielt alleine gegen einen Bot oder kümmert euch gemeinsam um ein Haustier. Die Spiele laufen auf einem Rechner mit Docker. Auf den Handys genügt ein Browser.

[![Tests und Docker-Start](https://github.com/loserat/game-zentrale/actions/workflows/test.yml/badge.svg)](https://github.com/loserat/game-zentrale/actions/workflows/test.yml) · [Schnellstart](#schnellstart) · [Spielanleitungen](docs/spiele.md) · [Was ist neu?](CHANGELOG.md) · [Adminbereich](#adminbereich) · [Betrieb und Sicherungen](docs/sammlung.md)

![Startseite der Game-Zentrale mit allen elf Spielen](docs/screenshots/zentrale.png)

## Schnellstart

Für eine neue Installation brauchst du Git, Docker mit aktuellem Compose, eine Shell und OpenSSL. Starte Docker und führe diese drei Befehle im Terminal aus.

```sh
git clone https://github.com/loserat/game-zentrale.git
cd game-zentrale
./games.sh
```

1. Öffne die **[Game-Zentrale](http://localhost:8100)** auf dem Rechner.
2. Am Handy öffnest du im selben WLAN `http://<IP-des-Rechners>:8100`. Verwende für alle Spiele dieselbe Adresse.
3. Für eine gemeinsame Partie eröffnet eine Person einen Tisch. Auf dem zweiten Handy in der Game-Zentrale unter **Offene Tische** auf **Beitreten** tippen und den eigenen Namen bestätigen. Das klappt auch direkt im Spiel. QR-Code, Link und Tischcode bleiben verfügbar. Die Markierung **Auch mit Bot** zeigt, welche Spiele einen Computergegner anbieten.

> [!IMPORTANT]
> Die Sammlung nutzt HTTP und die Ports 8098 bis 8108 im lokalen Netz. Verwende sie nur im vertrauten Heimnetz und richte keine Portfreigaben ins Internet ein. Für einen rein lokalen Start nutze `TWIST_BIND=127.0.0.1 ./games.sh`.

> [!NOTE]
> **Du hast bereits Sudoku Twist?** Die bisherige Einzelinstallation funktioniert weiterhin mit `./setup.sh` und `docker compose up -d`. Die Sammlung hat eigene Datenträger. Lies vor dem Wechsel die [Anleitung zur Übernahme](docs/sammlung.md#bestehendes-sudoku-übernehmen).

## Spiele

Die Links in dieser Tabelle öffnen die Spiele auf dem Rechner mit Docker. Auf dem Handy nutzt ihr die Spielkarten in der Zentrale.

| Spiel | Modus | Was dich erwartet |
| --- | --- | --- |
| [Sudoku Twist](http://localhost:8098) | Solo | Zahlen oder Farben, Notizen und ein optionaler Drehmodus mit Zeitbonus |
| [Knüppel](http://localhost:8099) | Zu zweit oder gegen Pip | Fünf Würfel, 13 Runden, Glücksstern und Vorschläge für den besten Eintrag |
| [Blocksport](http://localhost:8101) | Solo | Volle Reihen und Farbgruppen abräumen, Kettenreaktionen auslösen und Rekorde knacken |
| [Ponygotchi](http://localhost:8102) | Alleine oder gemeinsam | Ein Pony aufnehmen, streicheln, füttern und mit ihm spielen |
| [KotZi](http://localhost:8102/kotzi/) | Alleine oder gemeinsam | Eine Katze pflegen, ihr Fell wählen und mit einem Wollknäuel spielen |
| [Alien ärgert sich](http://localhost:8103) | Zu zweit oder gegen Novi | Mit drei Aliens durch den Orbit fliegen, Sterne nutzen und Gegner fangen |
| [quadro4quatschi](http://localhost:8104) | Zu zweit oder gegen Blubb | Vier Meerestiere waagerecht, senkrecht oder diagonal verbinden |
| [Flottenfunk](http://localhost:8105) | Zu zweit oder gegen Boje | Schiffe versenken mit Sonar, zwei Karten und Wiederholung |
| [Bruno](http://localhost:8106) | Zu zweit oder gegen Momo | Farben und Zahlen kombinieren, Bären-Doppel legen und die Hand leeren |
| [Paaradies](http://localhost:8107) | Solo, zu zweit oder gegen Pico | 6 bis 64 Felder, fünf Motivwelten und anpassbare Merkhilfen |
| [Hirnschmalz](http://localhost:8108) | Solo, gegen Pip oder zu zweit | Zehn Denkspiele, Tagesmix, Duelle und Teamspiel |

<p align="center">
  <img src="docs/screenshots/knueppel.png" width="24%" alt="Knüppel mit zwei gehaltenen Würfeln und grünem Wertungsvorschlag">
  <img src="docs/screenshots/blocksport.png" width="24%" alt="Blocksport mit Vorschau auf die Landeposition">
  <img src="docs/screenshots/kotzi.png" width="24%" alt="KotZi mit der schnurrenden Katze Mochi">
  <img src="docs/screenshots/paare.png" width="24%" alt="Paaradies mit 16 Tierkarten in der Vorschau">
</p>

Alle elf [Spielanleitungen](docs/spiele.md) erklären die Bedienung am Handy und die Regeln. Für eine erste gemeinsame Runde bieten sich [Knüppel](docs/spiele.md#knüppel) oder [Hirnschmalz](docs/sammlung.md#hirnschmalz) an. Bei [Paaradies](docs/spiele.md#paaradies) könnt ihr mit sechs Feldern beginnen.

### Punkte sammeln und Tiere versorgen

Spiele zum Beispiel eine Runde Alien ärgert sich. Für einen Sieg erhältst du 30 Futterpunkte. Öffne anschließend im selben Browser den Futterladen. Damit kannst du zwei Fische für deine Katze kaufen oder Karotten und Gurken für dein Pony. Grundfutter gibt es immer kostenlos.

Ponygotchi und KotZi teilen sich dein persönliches Futterkonto. Jedes Tier hat seinen eigenen Spielstand und Futterkorb. Über **Teilen** kannst du eine zweite Person einladen, dasselbe Tier zu pflegen. Die [Punktetabelle](docs/sammlung.md#futterpunkte) erklärt, wie jedes Spiel zählt.

Unter **Verwaltung → Punkte & Boni** legst du die Futterpunkte pro Spiel und den Bonus für abgeschlossene Partien fest. Als Startwert gibt es alle zehn Partien eines Spiels 5 FP zusätzlich.

Tippe bei deinem Tier auf **Freundschaft**, um seine Tricks zu üben. Füttern, Streicheln und Spielen am selben Tag bringen euch eine [Pflegeserie](docs/sammlung.md#freundschaft-und-tricks) mit standardmäßig bis zu 10 Futterpunkten am Tag pro Tierart.

## Adminbereich

Öffne **[die gemeinsame Verwaltung](http://localhost:8100/admin)**. Das Startskript erstellt das Passwort einmalig in `.secrets/zentrale`. Zeige es nur in einem privaten Terminal mit `cat .secrets/zentrale` an.

- **Spielstände** zeigen Profile, Tische, Ergebnisse und den Zustand der Tiere. Bei Sudoku sieht der Admin das aktive Feld samt Notizen. Beim Pausieren und Tabwechsel bleibt der letzte gespeicherte Stand sichtbar.
- **Belohnungen** werden sofort vom Sudoku-Guthaben abgezogen. Für jede eingelöste Prämie läuft eine Frist von 24 Stunden. Wer die Vereinbarung erfüllt hat, kann sie als erledigt markieren.
- **Punkte & Boni** regelt die [Futterpunkte je Spiel](docs/sammlung.md#futterpunkte). Den Drehbonus von Sudoku stellst du separat unter **Sudoku Twist → Drehbonus** ein. Voreingestellt sind 10 Punkte je Treffer.
- **Aufräumen** filtert nach Spiel, Inaktivität und leeren Gastprofilen. Der Papierkorb erlaubt eine Wiederherstellung. Endgültiges Löschen braucht eine weitere Bestätigung. Aktive Einträge und offene Belohnungen sind geschützt.

## Betrieb und Entwicklung

| Befehl | Wirkung |
| --- | --- |
| `./games.sh status` | Zustand der Dienste anzeigen |
| `./games.sh check` | Alle elf Spiele und ihre Admin-Verbindungen prüfen |
| `./games.sh logs` | Letzte Servermeldungen anzeigen |
| `./games.sh stop` | Sammlung anhalten und Daten behalten |
| `./games.sh update` | Nach einem Update die Dienste mit dem neuen Code starten |
| `node --test` | Mit Node.js 24 die Tests mit isolierten Daten ausführen |

Vor einem Update zuerst [die Sammlung sichern](docs/sammlung.md#sichern-und-aktualisieren). Bei Verbindungsproblemen hilft die [Fehlersuche](docs/sammlung.md#fehlersuche). Die [Anleitung zur Sudoku-Einzelinstallation](docs/betrieb.md) bleibt separat verfügbar.

Die Spielserver verwenden integrierte Node.js-Module. Die Browseroberflächen bestehen aus HTML, CSS, JavaScript und lokalen Grafiken. [GitHub Actions](.github/workflows/test.yml) prüft die Spiele und beide Docker-Startvarianten. Die Screenshots zeigen Testpartien mit erfundenen Profilen. Hinweise zum mitgelieferten QR-Code-Modul stehen unter [Drittanbieter](THIRD_PARTY.md).
