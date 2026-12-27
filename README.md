# Sudoku Twist · Game-Zentrale

**Sieben Browserspiele fürs eigene WLAN.** Eröffnet einen Tisch auf zwei Handys, spielt alleine gegen einen Bot oder kümmert euch gemeinsam um ein Haustier. Die Spiele laufen auf einem Rechner mit Docker. Auf den Handys genügt ein Browser.

[![Tests und Docker-Start](https://github.com/loserat/sudoku-twist/actions/workflows/test.yml/badge.svg)](https://github.com/loserat/sudoku-twist/actions/workflows/test.yml) · [Schnellstart](#schnellstart) · [Spiele](#spiele) · [Adminbereich](#adminbereich) · [Betrieb und Sicherungen](docs/sammlung.md)

![Startseite der Game-Zentrale mit allen sieben Spielen](docs/screenshots/zentrale.png)

## Schnellstart

Für eine neue Installation brauchst du Git, Docker mit aktuellem Compose, eine Shell und OpenSSL. Starte Docker und führe diese drei Befehle im Terminal aus.

```sh
git clone https://github.com/loserat/sudoku-twist.git
cd sudoku-twist
./games.sh
```

1. Öffne die **[Game-Zentrale](http://localhost:8100)** auf dem Rechner.
2. Am Handy öffnest du im selben WLAN `http://<IP-des-Rechners>:8100`. Verwende für alle Spiele dieselbe Adresse.
3. Für eine gemeinsame Partie wählt ihr ein Spiel, gebt eure Namen ein und verbindet euch per QR-Code, Link oder Tischcode. Für eine Solo-Runde genügt **Gegen Bot spielen**.

> [!IMPORTANT]
> Die Sammlung nutzt HTTP und die Ports 8098 bis 8104 im lokalen Netz. Verwende sie nur im vertrauten Heimnetz und richte keine Portfreigaben ins Internet ein. Für einen rein lokalen Start nutze `TWIST_BIND=127.0.0.1 ./games.sh`.

> [!NOTE]
> **Du hast bereits Sudoku Twist?** Die bisherige Einzelinstallation funktioniert weiterhin mit `./setup.sh` und `docker compose up -d`. Die Sammlung hat eigene Datenträger. Lies vor dem Wechsel die [Anleitung zur Übernahme](docs/sammlung.md#bestehendes-sudoku-übernehmen).

## Spiele

| Spiel | Modus | Was dich erwartet |
| --- | --- | --- |
| [Sudoku Twist](http://localhost:8098) | Solo | Zahlen oder Farben, Notizen und ein optionaler Drehmodus mit Zeitbonus |
| [Knüppel](http://localhost:8099) | Zu zweit oder gegen Pip | Fünf Würfel, 13 Runden, Glücksstern und Vorschläge für den besten Eintrag |
| [Blocksport](http://localhost:8101) | Solo | Volle Reihen und Farbgruppen abräumen, Kettenreaktionen auslösen und Rekorde knacken |
| [Ponygotchi](http://localhost:8102) | Alleine oder gemeinsam | Ein Pony aufnehmen, streicheln, füttern und mit ihm spielen |
| [KotZi](http://localhost:8102/kotzi/) | Alleine oder gemeinsam | Eine Katze pflegen, ihr Fell wählen und mit einem Wollknäuel spielen |
| [Alien ärgert sich](http://localhost:8103) | Zu zweit oder gegen Novi | Mit drei Aliens durch den Orbit fliegen, Sterne nutzen und Gegner fangen |
| [quadro4quatschi](http://localhost:8104) | Zu zweit oder gegen Blubb | Vier Meerestiere waagerecht, senkrecht oder diagonal verbinden |

<p align="center">
  <img src="docs/screenshots/knueppel.png" width="31%" alt="Knüppel mit zwei gehaltenen Würfeln und grünem Wertungsvorschlag">
  <img src="docs/screenshots/blocksport.png" width="31%" alt="Blocksport mit Vorschau auf die Landeposition">
  <img src="docs/screenshots/kotzi.png" width="31%" alt="KotZi mit der schnurrenden Katze Mochi">
</p>

<details>
<summary>Weitere Handyansichten und Spielregeln</summary>

<p align="center">
  <img src="docs/screenshots/alien.png" width="31%" alt="Nächster Flug im Orbit">
  <img src="docs/screenshots/quadro.png" width="31%" alt="Partie gegen Blubb">
  <img src="docs/screenshots/ponygotchi.png" width="31%" alt="Pony Stern auf der Weide">
</p>

Jedes Spiel hat eine eigene Hilfe. Für Sudoku findest du zusätzlich eine [ausführliche Spielanleitung](docs/spiel.md) mit Farbzuordnung, Tastenkürzeln und einem Rechenbeispiel für die Boni.

![Sudoku mit neun Farben im Querformat](docs/screenshots/tablet.png)
</details>

### Punkte sammeln und Tiere versorgen

Spiele zum Beispiel eine Runde Alien ärgert sich. Für einen Sieg erhältst du 30 Futterpunkte. Öffne anschließend im selben Browser den Futterladen. Damit kannst du zwei Fische für deine Katze kaufen oder Karotten und Gurken für dein Pony. Grundfutter gibt es immer kostenlos.

Ponygotchi und KotZi teilen sich dein persönliches Futterkonto. Jedes Tier hat seinen eigenen Spielstand und Futterkorb. Über **Teilen** kannst du eine zweite Person einladen, dasselbe Tier zu pflegen. Die [Punktetabelle](docs/sammlung.md#futterpunkte) erklärt, wie jedes Spiel zählt.

## Adminbereich

Öffne **[die gemeinsame Verwaltung](http://localhost:8100/admin)**. Das Startskript erstellt das Passwort einmalig in `.secrets/zentrale`. Zeige es nur in einem privaten Terminal mit `cat .secrets/zentrale` an.

- **Spielstände** zeigen Profile, Tische, Ergebnisse und den Zustand der Tiere. Bei Sudoku sieht der Admin das aktive Feld samt Notizen. Beim Pausieren und Tabwechsel bleibt der letzte gespeicherte Stand sichtbar.
- **Belohnungen** zeigen eingelöste Sudoku-Prämien mit einer Frist von 24 Stunden. Wer die Vereinbarung erfüllt hat, kann sie als erledigt markieren.
- **Aufräumen** filtert nach Spiel, Inaktivität und leeren Gastprofilen. Der Papierkorb erlaubt eine Wiederherstellung. Endgültiges Löschen braucht eine weitere Bestätigung. Aktive Einträge und offene Belohnungen sind geschützt.

## Betrieb und Entwicklung

| Befehl | Wirkung |
| --- | --- |
| `./games.sh status` | Zustand der Dienste anzeigen |
| `./games.sh check` | Alle sieben Spiele und ihre Admin-Verbindungen prüfen |
| `./games.sh logs` | Letzte Servermeldungen anzeigen |
| `./games.sh stop` | Sammlung anhalten und Daten behalten |
| `./games.sh update` | Nach einem Update die Dienste mit dem neuen Code starten |
| `node --test` | Mit Node.js 24 die Tests mit isolierten Daten ausführen |

Die [Betriebsanleitung](docs/sammlung.md) enthält den Projektaufbau, Sicherungen und Hilfe bei Verbindungsproblemen. Die [Anleitung zur Sudoku-Einzelinstallation](docs/betrieb.md) bleibt separat verfügbar.

Die Spielserver verwenden integrierte Node.js-Module. Die Browseroberflächen bestehen aus HTML, CSS, JavaScript und lokalen Grafiken. [GitHub Actions](.github/workflows/test.yml) prüft die Spiele und beide Docker-Startvarianten. Die Screenshots zeigen Testpartien mit erfundenen Profilen. Hinweise zum mitgelieferten QR-Code-Modul stehen unter [Drittanbieter](THIRD_PARTY.md).
