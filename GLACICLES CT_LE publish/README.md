# Glacicles – Schweizer Gletscher schmelzen

**Team:** [Carolina Tomaselli], [Luana Ernst]

Glacicles shows how twelve Swiss glaciers, from large to small, have melted since 1915. Each glacier hangs as an icicle whose length shows how much ice is left compared with 1915, and the meltwater collects in a basin below. A timeline runs through the measurements up to 2026 and on to 2100 in three climate scenarios; glaciers can be compared, stacked on top of each other and heard as dripping water. Available in German, English, French, Italian and Romansh.

![Preview](preview.png)

## How to view

Open the folder with any static web server, for example `python3 -m http.server 8080` inside this folder, then go to http://localhost:8080. No install, build step or server code is needed.

## Folder contents

| Path | Content |
|---|---|
| `index.html` | the page |
| `css/style.css` | layout and design |
| `js/app.js` | chart, interaction and sound |
| `js/i18n.js` | translations (DE, EN, FR, IT, RM) |
| `data/glacier-data.js` | prepared glacier data (loaded as a script, so it also works without fetch) |
| `images/` | background graphics (SVG) |
| `fonts/` | web fonts |
| `lib/d3.min.js` | D3.js 7.9.0, local copy |
| `preview.png` | screenshot, 1200 × 630 px |

## Data sources

- **GLAMOS – Glacier Monitoring Switzerland** (glamos.ch): annual mass balance (release 2026), geodetic volume change (release 2025), length change, glacier inventory.
- **Huss, M. & Hock, R. (2015):** A new model for global glacier change and sea-level rise. *Frontiers in Earth Science* 3:54 – projection 2027–2100 (RCP 2.6 / 4.5 / 8.5).
- **Bahr, D. B. et al. (1997):** volume–area scaling, used to estimate ice volume from area.
- Facts in the text: Swiss Federal Office of Energy SFOE (hydropower statistics 2025), Federal Office for the Environment FOEN (greenhouse gas inventory 2024), MeteoSwiss (climate scenarios CH2025), IPCC AR5 (2013).

Volumes are estimates; percentages relative to 1915 are more reliable. Years without a measurement are filled from the other glaciers and adjusted to the geodetic volume changes.

## Credits

- **D3.js** 7.9.0 – Mike Bostock and contributors, ISC licence (d3js.org)
- **Inter** – Rasmus Andersson, SIL Open Font License 1.1
- **Instrument Serif** – Instrument, SIL Open Font License 1.1
- **Moderniz** – Eko Bimantara (umlauts and accents added for this project; check that your licence allows web use)
- Development supported by Claude (Anthropic)
