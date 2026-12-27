[← Game-Zentrale](README.md) · [Spielanleitungen](docs/spiele.md) · [Sichern und aktualisieren](docs/sammlung.md#sichern-und-aktualisieren)

# Änderungen

## 27. Dezember 2026 · Mühle, Alien-Rennen und Sudoku-Belohnungen

### Auf dem Spieltisch

- **[MühlenMischmasch](docs/spiele.md#mühlenmischmasch)** ist neu. Spielt auf zwei Handys oder gegen Milla in drei Stärken. Erlaubte Züge sind markiert, Rücknahmen im Duell brauchen die Zustimmung der Gegenseite. Holz- und Nachtbrett lassen sich pro Gerät wählen.
- **[Alien ärgert sich](docs/spiele.md#alien-ärgert-sich)** bietet Mondring, Novabucht und Sonnenwind mit ein bis fünf Aliens pro Person. Start mit Sechs, Startfeld räumen, Fangen und genaues Einrücken gelten auch gegen Novi. Bestehende Tische behalten ihre bisherigen Regeln.
- Die Zentrale zeigt freie Plätze beider Spiele. In der Verwaltung siehst du die letzten Mühle-Züge sowie bei Alien die gewählte Karte, die Basis und die belegten Zielplätze. Die Futterpunkte lassen sich unter **Punkte & Boni** einstellen.

### Sudoku Twist

- **[Einlöselimits](docs/sammlung.md#verwaltung-und-datenschutz)** gelten pro Profil über alle Prämien hinweg. Anzahl im gleitenden Zeitraum, Mindestabstand und offene Wünsche sind einzeln einstellbar. Anfangs ist alles unbegrenzt. Das Geschenk zeigt die Wartezeit. Der Server prüft jede Einlösung, auch nach einer Verbindungsunterbrechung.
- **[Erhalt bestätigen](docs/spiel.md#belohnungen)** schließt den Wunsch ab. Nach der Erfüllungsmeldung des Admins wählt das Profil **Ja, erhalten** oder **Noch nicht**. Im zweiten Fall erscheint die Aufgabe mit ihrer ursprünglichen Frist wieder in der Verwaltung. Die Punkte werden nur einmal abgezogen.
- Der **[Jahresrückblick](docs/spiel.md#jahresrückblick)** zeigt Einlösungen pro Monat, ausgegebene Punkte, Lieblingsprämien, offene Wünsche und Erfüllungszeiten. In der Verwaltung kannst du zwischen einzelnen Profilen und der Gesamtauswertung wechseln.

### Hinweise zum Update

Die Sammlung enthält weiterhin elf Spiele. MühlenMischmasch nutzt Port 8109 und das neue Volume `muehle`. Hirnschmalz entfällt. Sein bisheriger Port 8108 wird frei, sobald der alte Dienst gestoppt ist. Bereits gutgeschriebene Futterpunkte bleiben erhalten. Ausstehende Belege können auf der bisherigen Installation weiterhin verbucht werden.

Vor dem Wechsel [die Sammlung sichern und den alten Dienst anhalten](docs/sammlung.md#sichern-und-aktualisieren). Für die [Sudoku-Einzelinstallation](docs/betrieb.md) gehören die beiden Dateien für den Jahresrückblick aus `apps/hub/public/` zum Update.

---

## 27. Dezember 2026 · Von sieben auf elf Spiele

### Vier neue Spiele

| Spiel | Neu in der Sammlung |
| --- | --- |
| [Flottenfunk](docs/spiele.md#flottenfunk) | Flotte aufstellen, Zielradar und eigene Karte tauschen, optionales Sonar nutzen und Schüsse im Logbuch nachspielen |
| [Bruno](docs/spiele.md#bruno) | Kartenduell mit drei Regelvarianten, Bären-Doppeln, anpassbarem Nachziehen und eigenen Anzeigeoptionen pro Gerät |
| [Paaradies](docs/spiele.md#paaradies) | Paare auf 6 bis 64 Feldern suchen, fünf Motivwelten, konfigurierbare Vorschau und persönliche Solorekorde |
| Hirnschmalz | Zehn Denkspiele, Tagesmix, Marathon, Duell, Best of 5, Team und Training mit oder ohne Pip |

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
