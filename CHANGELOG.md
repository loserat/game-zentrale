[← Game-Zentrale](README.md) · [Spielanleitungen](docs/spiele.md) · [Sichern und aktualisieren](docs/sammlung.md#sichern-und-aktualisieren)

# Änderungen

## 27. Dezember 2026 · Von sieben auf elf Spiele

### Vier neue Spiele

| Spiel | Neu in der Sammlung |
| --- | --- |
| [Flottenfunk](docs/spiele.md#flottenfunk) | Flotte aufstellen, Zielradar und eigene Karte tauschen, optionales Sonar nutzen und Schüsse im Logbuch nachspielen |
| [Bruno](docs/spiele.md#bruno) | Kartenduell mit drei Regelvarianten, Bären-Doppeln, anpassbarem Nachziehen und eigenen Anzeigeoptionen pro Gerät |
| [Paaradies](docs/spiele.md#paaradies) | Paare auf 6 bis 64 Feldern suchen, fünf Motivwelten, konfigurierbare Vorschau und persönliche Solorekorde |
| [Hirnschmalz](docs/sammlung.md#hirnschmalz) | Zehn Denkspiele, Tagesmix, Marathon, Duell, Best of 5, Team und Training mit oder ohne Pip |

### Gemeinsam spielen

- [Offene Tische](docs/sammlung.md#zusammen-spielen) erscheinen direkt in der Zentrale und im jeweiligen Spiel. Der zweite Platz lässt sich am Handy mit dem eigenen Namen belegen. Links, QR-Codes und Tischcodes funktionieren weiterhin.
- Hirnschmalz speichert Einzelspiel und eigenen Mix getrennt. Am Handy lassen sich Rundenlänge, Schwierigkeit und Zeitlimit direkt über dem Startknopf ändern. Neue Partien allein und gegen Pip starten ohne weitere Bestätigung.

### Punkte und Tierpflege

- [Sudoku-Belohnungen](docs/spiel.md#belohnungen) verbrauchen Guthaben. Eine Rücknahme der letzten offenen Einlösung erstattet den Preis. In der Verwaltung bleiben offene Aufgaben auch nach Ablauf der 24 Stunden sichtbar.
- Der Drehbonus von Sudoku beträgt standardmäßig 10 Punkte je Treffer. Die Verwaltung kann Betrag und Obergrenze pro Rätsel festlegen.
- [Punkte & Boni](docs/sammlung.md#futterpunkte) steuert die Futterpunkte je Spiel, Rundenboni und Pflegeserien. Hirnschmalz hat zusätzliche Prämien für den Tagesmix, Serien und Rekorde sowie ein Tageslimit.
- Ponygotchi und KotZi haben [Freundschaftsstufen und lernbare Tricks](docs/sammlung.md#freundschaft-und-tricks). Die Verwaltung zeigt Pflegefortschritt, Serien und gelernte Tricks.

### Für bestehende Installationen

Die vollständige Sammlung nutzt jetzt die Ports 8098 bis 8108 und zehn Datenvolumes. Neu sind die Dienste und Volumes `flotte`, `bruno`, `paare` und `hirn`. Vor dem Update [die bestehende Installation sichern](docs/sammlung.md#sichern-und-aktualisieren). Den bisherigen Compose-Projektnamen beibehalten, damit Docker die vorhandenen Daten wieder einbindet. Der separate Start von Sudoku Twist bleibt möglich.
