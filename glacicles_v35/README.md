# Glacicles – Schweizer Gletscher schmelzen (Version 35)

Interaktive Datenvisualisierung: 12 Schweizer Gletscher als Eiszapfen, 1915–2100.
Messungen bis 2026 (GLAMOS: Massenbilanz, geodätische Volumenänderung, Längenänderung), danach Projektion (Huss & Hock 2015, RCP2.6 / 4.5 / 8.5).
Sprachen: DE, EN, FR, IT, RM.

## Dateien
- `index.html` – Seite
- `style.css` – Gestaltung
- `app.js` – Grafik, Interaktion, Ton
- `data.js` – Gletscherdaten
- `i18n.js` – Übersetzungen
- `bg_*.svg` – Hintergründe
- `fonts/` – Inter und Instrument Serif (SIL Open Font License), Moderniz für die Titel mit Eiseffekt als SVG-Filter in index.html (© Eko Bimantara – Lizenz prüfen; Umlaute und Akzente ergänzt)
- `standalone/glacicles.html` – alles in einer einzigen Datei (zum direkten Öffnen oder Verschicken)

## Starten
`index.html` im Browser öffnen. d3.js wird von cdnjs geladen, es braucht also Internet.

## GitHub Pages
Inhalt des Ordners in ein Repository hochladen, dann unter Settings → Pages den Branch `main` (Ordner `/root`) wählen.

## Quellen
GLAMOS – Glacier Monitoring Switzerland; Huss & Hock (2015); IPCC AR5 (2013); BAFU, Treibhausgasinventar 2024;
BFE, Statistik der Wasserkraft 2025; MeteoSchweiz, Klimaszenarien CH2025.

## Skripte
- `scripts/build_data.py` – erzeugt `data.js` aus den GLAMOS-CSV-Dateien: `python3 build_data.py <ordner-mit-csv> data.js`
- `scripts/accents.py` – ergänzt Moderniz um Umlaute/Akzente: `python3 accents.py Moderniz.otf fonts/moderniz.woff2`
