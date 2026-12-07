# Gletscher als Eiszapfen – Web-Prototyp (d3.js)

Start: `index.html` im Browser öffnen (braucht Internet für d3 von cdnjs). Parameter zum Testen: `?year=2050&glacier=B36-26,B45-04,B52-32` (bis 3 Gletscher), `&scenario=rcp26`.

- `app.js` Zeichnung, Animation, Zeitstrahl, Kopfzeile, Werkzeugleiste, Seitenleiste (Kopfzeile und Werkzeugleiste werden erzeugt, `index.html` muss nicht geändert werden)
- `style.css` Farben oben unter `:root`, Gruppenfarben `--g-gross`, `--g-mittel`, `--g-klein`
- `data.js` vorberechnete Daten (erzeugt)
- `build_data.py` erzeugt `data.js` aus `data/*.csv`: `python3 build_data.py data data.js`

Auswahl: 12 Gletscher in drei Grössengruppen nach heutiger Fläche (gross > 8 km², mittel 2–8 km², klein < 2 km²), je die mit den längsten Messreihen: Aletsch, Allalin, Rhone, Corbassière · Silvretta, Clariden, Schwarzberg, Gries, Giétro · Hohlaub, Basòdino, Adler. Liste in `GROUPS` in `build_data.py`.

Darstellung: alle Zapfen gleich lang bei 100 %. Jede Linie = feste Wassermenge je Gruppe (gross 0,2 km³, mittel 0,02 km³, klein 0,01 km³; `GI` in `app.js`). Gewählte Gletscher (bis 3) bekommen einen eigenen Wasserblock (Höhe = geschmolzener Anteil, dazu km³ und Anteil am Total).

Methode (Messzeitraum): Volumen je Gletscher im Jahr 2000 V = 0.034 · A^1.36, dann vor- und rückwärts mit Massenbilanz × Fläche fortgeschrieben (1915–2025). 100 % = grösstes Volumen seit 1915. Vor dem Messbeginn eines Gletschers folgt er dem Mittel der drei Referenz-Gletscher mit Reihen seit 1915 (Aletsch, Silvretta, Clariden); nur Gletscher mit mindestens 40 Messjahren erhalten zusätzlich ihren eigenen Abstand zur Referenz.

## Projektion 2026–2100 (optional, zwei Szenarien)

Nach Huss & Hock (2015), _A new model for global glacier change and sea-level rise_, Front. Earth Sci. 3:54 (GloGEM). Gewählt sind zwei der drei Szenarien der Studie:

| Szenario                   | Studie: Zentraleuropa, Eisvolumen 2010–2100 | dieses Modell (12 Gletscher) |
| -------------------------- | ------------------------------------------- | ---------------------------- |
| Nachhaltig (RCP2.6)        | −77 ± 12 %                                  | −79.2 %                      |
| Weiter wie bisher (RCP8.5) | −98 ± 2 %                                   | −96.8 %                      |

GloGEM selbst wird nicht nachgerechnet (dafür wären Klimadaten und das globale Gletscherinventar nötig). Stattdessen rechnet `build_data.py` ein vereinfachtes Modell, das auf die Zentraleuropa-Werte der Studie kalibriert ist:

- **Antrieb:** Anstieg der Gleichgewichtslinie (ELA) gegenüber 2010 gemäss Abschnitt 5.4 der Studie (RCP8.5 nahezu linear auf +500 m bis 2100; RCP2.6 flacht nach Jahrhundertmitte ab, +100 m bis 2100). Die Zwischenwerte sind aus der Beschreibung abgeleitet, nicht aus Zahlen der Studie.
- **Massenbilanz:** `B(t) = B(2011–2025) + G_BAL · (PHI · Δ mittlere Höhe durch den Rückzug − Δ ELA)`.
- **Höhenverteilung:** dreieckig unter- und oberhalb der ELA, der Flächenanteil oberhalb entspricht dem AAR (Mittel 2011–2025, Spalten `ELA`, `AAR`, `hmin`, `hmax` aus `massbalance_observation.csv`). Der Gletscher schrumpft von unten her.
- **Fläche:** aus dem Volumen über die Volumen-Flächen-Skalierung.
- **Kalibrierung:** `G_BAL = 0.011` m w.e. pro m und `PHI = 0.15` sind zwei angepasste Parameter für die zwei Zielwerte der Studie. Die Übereinstimmung der Endwerte ist also gewollt. Neu anpassen: `python3 build_data.py data data.js --calibrate`.
- **Unabhängige Gegenprobe:** Aletsch 1999–2100: −76 % (RCP2.6) und −96 % (RCP8.5). Die Studie nennt −80 % (RCP4.5) und die Arbeit von Jouvet et al. −88 %, beide liegen dazwischen.

Grenzen: eine einzige Kalibrierung für eine ganze Region, vereinfachte Höhenverteilung, keine Eisdynamik. Es ist eine Szenario-Darstellung, keine Prognose.

## Stand v14 (GLACICLES)

- Titel «GLACICLES» in der Schrift Gruppo (Google Fonts, wird online geladen).
- Zwei Achsen mit gemeinsamer 100-%-Linie: oben verbleibendes Eis (0 % an der Decke), unten geschmolzenes Eis aller Gletscher (0 % am Boden).
- Farbe = Grösse (blau gross, türkis mittel, weiss klein). Namen schräg über den Zapfen.
- Linien auf den Zapfen = Volumen: durchgezogen 1 km³ Wasser (nur Gletscher ab 3 km³), sonst gestrichelt 0,05 km³. Einstellbar oben in `app.js` (`LINE_SOLID`, `LINE_DASH`, `SOLID_FROM`).
- Tropfen: 1 Tropfen = 1 % des Eises eines Gletschers, Rate folgt der Schmelzrate des gewählten Jahres (`DROP_FRAC`, `YEARS_PER_SEC`).
- Auswahl von bis zu 3 Gletschern: Box im Wasser = Anteil am gesamten Schmelzwasser (Volumen), Hover zeigt % geschmolzen.
- Sprache: Schalter DE | EN in der Leiste, oder `?lang=en`. Alle Texte stehen im Objekt `TX` am Anfang von `app.js`.
