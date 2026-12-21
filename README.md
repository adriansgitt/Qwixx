# Qwixx Scorecard

Digitaler Qwixx-Wertungszettel zum Abhaken im Browser (Handy, Tablet, PC).

**Online:** https://adriansgitt.github.io/QwixxScorecard/

## Funktionen

- Zettel im Original-Layout (Rot/Gelb 2–12, Grün/Blau 12–2)
- Punkte werden automatisch gezählt (1, 3, 6, 10 … 78 pro Reihe, −5 je Fehlwurf)
- Regeln werden geprüft:
  - nur von links nach rechts ankreuzen, übersprungene Zahlen verfallen
  - letzte Zahl erst ab 5 Kreuzen, schließt die Reihe, Schloss zählt als Extra-Kreuz
  - Reihe als „vom Mitspieler geschlossen“ markieren (Tipp auf das Schloss)
  - Spielende bei 2 geschlossenen Reihen oder 4 Fehlwürfen
- Rückgängig-Funktion, Spielstand bleibt beim Neuladen erhalten (localStorage)

## Veröffentlichen mit GitHub Pages

1. Dateien `index.html`, `style.css`, `app.js` und `README.md` ins Repo hochladen (Branch `main`, Hauptverzeichnis).
2. Im Repo: **Settings → Pages → Build and deployment**
   - Source: **Deploy from a branch**
   - Branch: **main**, Ordner **/ (root)** → **Save**
3. Nach 1–2 Minuten ist die Seite unter https://adriansgitt.github.io/QwixxScorecard/ erreichbar.
