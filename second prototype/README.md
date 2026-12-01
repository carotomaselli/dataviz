# 03 – Glacier compare

![Screen](screen.jpg)

- **Description:** Zwei Gletscher sind gewählt (Umriss in Cyan und Orange). Die Seitenleiste zeigt Satz zum Vergleich («A schmilzt X % schneller als B»), das verbleibende Eis beider, zwei Graphen und mögliche Einflüsse.
- **Trigger:** Zweiter Eiszapfen anklicken. Ein dritter Klick ersetzt den älteren der beiden. Erneuter Klick auf einen gewählten Zapfen wählt ihn ab.
- **Response:** «Zurück» (oder Esc / Klick in den Hintergrund) führt zu `01-overview`. Zeitstrahl ändert Jahr, Zahlen und Marker in den Graphen.
- **Data:** `massbalance_observation.csv`: `annual mass balance`, `glacier area`, `hmin`, `hmax`, `ELA` (Graph 2 und mögliche Einflüsse). Verbleibendes Eis (Graph 1) wird aus Massenbilanz × Fläche berechnet.
- **States:** Messjahr / Projektion (Badge). Noch kaum Eisverlust (< 3 %): Hinweis, den Zeitstrahl weiterzuschieben. Fast gleiche Werte: «Beide verlieren etwa gleich schnell Eis». Vor Messbeginn eines Gletschers: Hinweis «rekonstruiert».
- **Remarks:** «X % schneller» = Verhältnis des bisherigen Eisverlusts beider Gletscher. Die Einflüsse sind Hinweise aus Fläche und Höhenlage, keine Ursachenanalyse.
