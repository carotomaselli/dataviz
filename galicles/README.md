# Galicles – Schweizer Gletscher schmelzen

Interaktive Datenvisualisierung: 12 Schweizer Gletscher als Eiszapfen. Die Länge eines Zapfens zeigt, wie viel Eis seit 1915 übrig ist; das Becken darunter sammelt das Schmelzwasser. Zeitstrahl 1915–2100 (Messungen bis 2026, danach Projektion in drei Klimaszenarien), Vergleich von bis zu 3 Gletschern, Tropfgeräusche und fünf Sprachen (DE, EN, FR, IT, RM).

## Inhalt

```
index.html              Seite (Startseite + Grafik)
css/style.css           Gestaltung
js/app.js               Grafik, Animation, Ton, Sprachwechsel (d3.js v7)
js/data.js              aufbereitete Gletscherdaten (aus data/raw erzeugt)
js/i18n.js              Übersetzungen
assets/bg_ice.svg       Hintergrund (Eisrisse)
data/raw/*.csv          Originaldaten GLAMOS
scripts/build_data.py   erzeugt js/data.js aus den CSV-Dateien
scripts/make_background.py  erzeugt assets/bg_ice.svg
.nojekyll               damit GitHub Pages die Dateien unverändert ausliefert
```

d3.js wird vom CDN (cdnjs) geladen; sonst braucht die Seite nichts.

## Lokal ansehen

Wegen der getrennten Dateien am besten über einen kleinen Webserver:

```
python3 -m http.server 8000
```

Dann <http://localhost:8000> öffnen.

## Auf GitHub veröffentlichen (GitHub Pages)

1. Auf github.com ein neues Repository anlegen, z. B. `galicles` (öffentlich).
2. Den Inhalt dieses Ordners hochladen – entweder im Browser über «Add file → Upload files» (alle Dateien und Ordner hineinziehen) oder per Terminal:
   ```
   git init
   git add .
   git commit -m "Galicles"
   git branch -M main
   git remote add origin https://github.com/BENUTZERNAME/galicles.git
   git push -u origin main
   ```
3. Im Repository: Settings → Pages → «Deploy from a branch», Branch `main`, Ordner `/ (root)` → Save.
4. Nach ein bis zwei Minuten ist die Seite unter `https://BENUTZERNAME.github.io/galicles/` erreichbar.

Eine Sprache lässt sich direkt verlinken, z. B. `…/galicles/?lang=fr`.

## Daten neu erzeugen

```
pip install numpy scipy        # nur für den Hintergrund nötig
python3 scripts/build_data.py data/raw js/data.js
python3 scripts/make_background.py assets/bg_ice.svg
```

## Methode (kurz)

- Messungen: GLAMOS – Swiss Glacier Monitoring Network (Massenbilanz, Längenänderung, Flächen), 1915–2026.
- Eisvolumen geschätzt: heutiges Volumen aus der Fläche (V = 0,034 · A^1,36), rückwärts mit der gemessenen Massenbilanz.
- Länge: rückwärts mit den gemessenen Längenänderungen; Jahre ohne Messung geschätzt.
- Projektion 2027–2100: Huss & Hock (2015), Mitteleuropa, Volumenverlust 2010–2100 von −77 % (RCP2.6), −89 % (RCP4.5) und −98 % (RCP8.5).
- Erwärmung pro Szenario: IPCC AR5, globale Mitteltemperatur 2081–2100 gegenüber 1986–2005.
- Im Tooltip steht «ca.», wo für das gewählte Jahr kein Messwert vorliegt.

## Quellen

- GLAMOS – Glacier Monitoring Switzerland, <https://www.glamos.ch> (Daten gemäss den Nutzungsbedingungen von GLAMOS zitieren).
- Huss, M. & Hock, R. (2015): A new model for global glacier change and sea-level rise. Frontiers in Earth Science 3:54.
- IPCC (2013): Fifth Assessment Report, Working Group I, Summary for Policymakers.
- d3.js, <https://d3js.org> (ISC-Lizenz).

## Hinweis zu den Übersetzungen

Die rätoromanischen Texte (Rumantsch Grischun) sind ein Entwurf und sollten vor einer Veröffentlichung gegengelesen werden.
