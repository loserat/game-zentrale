![Sudoku Twist – Neun Zahlen. Neun Farben. Und plötzlich dreht sich alles.](docs/screenshots/cover.png)

<p align="center">
  <a href="https://github.com/loserat/sudoku-twist/actions/workflows/test.yml"><img alt="Tests und Docker-Start" src="https://github.com/loserat/sudoku-twist/actions/workflows/test.yml/badge.svg"></a>
  <br>
  <a href="#schnellstart">Schnellstart</a> ·
  <a href="docs/spiel.md">Spielregeln & Punkte</a> ·
  <a href="docs/betrieb.md">Heimnetz & Sicherungen</a> ·
  <a href="#dashboard">Dashboard</a>
</p>

# Sudoku Twist

Du hast die fehlende Sieben endlich gefunden. Dann dreht sich das ganze Brett um 90 Grad. Weißt du noch, wo sie hingehört? **Löse in den nächsten zehn Sekunden ein neues Feld und hol dir 500 Extrapunkte.**

Der Drehmodus ist freiwillig. Du kannst ganz in Ruhe mit Zahlen spielen, mitten in der Partie zu Farben wechseln und später auf demselben Gerät weitermachen. Ein Docker-Container im Heimnetz reicht für alle, die mitspielen wollen.

<p align="center">
  <img src="docs/screenshots/zahlen.png" width="32%" alt="Zahlenmodus mit Notizen und verbleibenden Ziffern">
  <img src="docs/screenshots/farben.png" width="32%" alt="Dieselbe Partie in neun Farben im dunklen Design">
  <img src="docs/screenshots/drehbonus.png" width="32%" alt="Konfetti für 500 Punkte nach der Drehung">
</p>

## Schnellstart

Du brauchst Git, Docker mit Compose v2, eine Shell und OpenSSL. Auf dem Handy oder Tablet genügt ein Browser.

```sh
git clone https://github.com/loserat/sudoku-twist.git
cd sudoku-twist
./setup.sh
docker compose up -d
```

**[Spiel öffnen](http://localhost:8098)** · **[Adminbereich öffnen](http://localhost:8098/admin)**

- **Am Handy** öffnest du im selben WLAN `http://<IP-des-Rechners>:8098`. Speichere die Adresse als Lesezeichen.
- **Beim ersten Start** kannst du einen Anzeigenamen wählen oder als Gast spielen. Sichere deinen privaten Code unter **Einstellungen → Spielstand & Wiederherstellung**.
- **Für den Adminbereich** erzeugt das Setup ein zufälliges Passwort in `.admin-passwort.txt`. Ein erneuter Aufruf lässt dein Passwort und deine Belohnungen bestehen.

> [!IMPORTANT]
> Die Standardkonfiguration öffnet Port 8098 auf allen Netzwerkschnittstellen und verwendet unverschlüsseltes HTTP. Nutze sie nur im vertrauten Heimnetz und richte keine Portfreigabe am Router ein. Für einen rein lokalen Start verwende im letzten Schritt `SUDOKU_LISTEN=127.0.0.1:8098 docker compose up -d`.

## Deine Runde, deine Regeln

| Wenn du … | Probier das aus |
| --- | --- |
| entspannt rätseln willst | Wähle **Leicht**, blende die Uhr aus und lass vollständig vergebene Zahlen verschwinden. |
| ein gutes Auge für Farben hast | Tippe auf die bunten Punkte. Die 1 wird gelb, die 9 schwarz und alle Notizen bleiben erhalten. |
| auf Punktejagd gehst | Löse mehrere Felder hintereinander. Bis zu fünf Tempopunkte pro Feld kommen beim Abschluss dazu. |
| eine Herausforderung suchst | Kombiniere **Schwer**, zufällige Drehrichtung und 30 Sekunden Bedenkzeit bis zur nächsten Drehung. |

Auf dem Tablet im Querformat liegen die Tasten neben dem Spielfeld. So bleibt das ganze Rätsel im Blick.

![Farbenmodus im Querformat mit seitlichem Eingabefeld und laufendem Dreh-Countdown](docs/screenshots/tablet.png)

## Dashboard

Unter `/admin` siehst du, wer gerade spielt, kannst die Rangliste öffnen, Sicherungen anlegen und Bonuspunkte vergeben. Das Live-Spielfeld erscheint nur nach aktiver Freigabe während des Spiels. Die Freigabe endet beim Neuladen.

**Wer macht morgen den Kaffee?** Der Beispielkatalog schaltet alle 2.000 Punkte einen Kaffee ans Bett und alle 4.000 Punkte einen Wunschfilm frei. Eigene Ideen trägst du direkt unter **Belohnungen** ein. Beim Einlösen bleiben die Punkte erhalten.

<details>
<summary><strong>Spielerübersicht mit drei erfundenen Profilen ansehen</strong></summary>

![Dashboard mit Spielstatus, Punkten und einem freigegebenen Farbsudoku](docs/screenshots/admin.png)

</details>

## Unter der Haube

- [Spielanleitung](docs/spiel.md) mit Farbzuordnung, Tastenkürzeln und einem Rechenbeispiel für die Boni.
- [Betrieb und Datenschutz](docs/betrieb.md) mit WLAN-Zugriff, Umzug auf ein neues Gerät und einer Sicherung des Docker-Volumes.
- [Spiel](index.html) und [Dashboard](admin.html) laufen mit HTML, CSS und JavaScript. Der [Node.js-Server](server.js) verwendet ausschließlich eingebaute Module.

Mit Node.js 24 genügt `node --test`. Die Tests prüfen unter anderem die Eindeutigkeit der Rätsel, Drehungen, Farbzuordnung, Live-Freigabe und Wiederherstellung. [GitHub Actions](.github/workflows/test.yml) startet zusätzlich eine frische Docker-Installation und ruft Spiel und Adminbereich auf.

Alle Screenshots stammen aus einer separaten Demo mit erfundenen Spielständen.
