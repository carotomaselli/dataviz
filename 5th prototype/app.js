/* Schweizer Gletscher als tropfende Eiszapfen – d3.js
   Daten: data.js (erzeugt von build_data.py aus GLAMOS-CSVs) */
(() => {
  const D = window.GLACIER_DATA;
  const G = D.glaciers, Y0 = D.y0, Y1 = D.y1, YO = D.yObsEnd;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Sprache: Deutsch / Englisch ----------
  let LANG = 'de';
  try { LANG = new URLSearchParams(location.search).get('lang') || localStorage.getItem('glacicles-lang') || 'de'; } catch (e) {}
  if (LANG !== 'en') LANG = 'de';
  const TX = {
    de: {
      grp: { gross: ['Gross', 'über 8 km²'], mittel: ['Mittel', '2 bis 8 km²'], klein: ['Klein', 'unter 2 km²'] },
      sorts: { area: 'Fläche (km²)', vol: 'Volumen (km³)', melt: 'Am schnellsten schmelzend (%)', len: 'Zungenrückzug (m)' },
      sortBy: 'Ordnen nach', lgSolid: v => `${v} km³ Wasser`, lgDash: v => `${v} km³ Wasser`, lgDrop: '2 % des Gletschers', legend: 'Legende', groupsAria: 'Grössengruppen ein- und ausblenden', reset: 'Anordnung zurücksetzen',
      scen: { rcp26: 'Nachhaltig', rcp85: 'Weiter wie bisher' },
      projTo: y => `Projektion bis ${y}:`, hide: '– ausblenden', proj: 'Projektion', obsUntil: y => `Messungen bis ${y}`,
      intro: (y0) => `Jeder Zapfen ist ein Gletscher, voll bei seinem grössten Volumen seit ${y0}. Die Farbe zeigt die Grösse (blau = gross, türkis = mittel, weiss = klein).
        Jeder Tropfen ist 2 % des Eises eines Gletschers: Je schneller er im Verhältnis schmilzt, desto öfter tropft er, vor allem wenn die Zeit läuft.
        Klicke bis zu drei Zapfen an, um sie zu vergleichen. Ziehe sie seitwärts oder auf einen anderen, um sie übereinanderzulegen.`,
      src: 'Daten: GLAMOS 2025, vor Messbeginn rekonstruiert',
      srcProj: (l, r) => `Projektion ${l} (${r}): vereinfachtes Modell nach Huss &amp; Hock (2015), keine Prognose`,
      melted: y => `seit ${y} geschmolzen`, ofTotal: 'des Totals',
      boxTip: (n, p, k) => `${n}: ${p} % geschmolzen <small>(${k} km³ Wasser)</small>`,
      iceAria: (n, g) => `${n} (${g}). Enter wählt aus, Pfeiltasten verschieben.`,
      soundOn: 'Ton an', soundOff: 'Ton aus', play: 'Zeitraffer abspielen', pause: 'Zeitraffer anhalten',
      panelOpen: 'Seitenleiste öffnen', panelClose: 'Seitenleiste schliessen', back: 'Zurück',
      outline: 'Umriss = grösster Zustand', dashedPale: (a, b) => ` · gestrichelt ${a}, blass ${b}`,
      sparkAria: 'Verlauf des verbleibenden Eisvolumens', measuredFrom: y => `Messung ab ${y}`, full: '100 % = grösstes Volumen',
      stack: 'Übereinanderlegen', remaining: 'Verbleibendes Eis (100 % = grösstes Volumen)', reasons: 'Mögliche Gründe (aus Fläche und Höhenlage)',
      area: 'Fläche', maxVol: 'Grösstes Volumen', water: 'Wasser', tongue: y => `Zunge seit ${y}`, shorter: 'm kürzer',
      measured: 'Gemessen', since: 'seit', recon: 'rekonstruiert', iceIn: y => `Eis ${y}`,
      leadFew: y => `Bis ${y} hat mindestens einer kaum Eis verloren. Schiebe den Zeitstrahl weiter.`,
      leadSame: y => `Bis ${y} verlieren alle etwa gleich schnell Eis.`,
      leadMore: (y, f, lf, r, sn, ls) => `Bis ${y} hat <b>${f}</b> ${lf} verloren, ${r}\u00a0% mehr als <b>${sn}</b> (${ls}).`,
      leadMid: (n, p) => ` <b>${n}</b> liegt mit ${p} dazwischen.`,
      tooLittle: 'noch zu wenig Verlust für einen Vergleich',
      reconBefore: (n, y) => `${n} vor ${y} rekonstruiert.`,
      why: {
        area: (a, b) => `kleinere Fläche (${a} statt ${b} km²)`,
        hmax: (a, b) => `weniger Höhenmeter: höchster Punkt bei ${a} statt ${b} m`,
        hmin: (a, b) => `tiefer endende Zunge (${a} statt ${b} m)`,
        ela: (a, b) => `höher liegende Gleichgewichtslinie (${a} statt ${b} m): weniger Fläche mit Schneezuwachs`,
        none: 'keine deutlichen Unterschiede bei Fläche und Höhenlage'
      },
      axIce: 'Verbleibendes Eis', axWater: 'Geschmolzenes Eis (alle)',
      chartAria: 'Eiszapfen stehen für Gletscher, der Block unten für das geschmolzene Eisvolumen', title: 'GLACICLES – Schweizer Gletscher schmelzen'
    },
    en: {
      grp: { gross: ['Large', 'over 8 km²'], mittel: ['Medium', '2 to 8 km²'], klein: ['Small', 'under 2 km²'] },
      sorts: { area: 'Area (km²)', vol: 'Volume (km³)', melt: 'Fastest melting (%)', len: 'Tongue retreat (m)' },
      sortBy: 'Sort by', lgSolid: v => `${v} km³ of water`, lgDash: v => `${v} km³ of water`, lgDrop: '2 % of the glacier', legend: 'Legend', groupsAria: 'Show or hide size groups', reset: 'Reset order',
      scen: { rcp26: 'Sustainable', rcp85: 'Business as usual' },
      projTo: y => `Projection to ${y}:`, hide: '– hide', proj: 'Projection', obsUntil: y => `Measured until ${y}`,
      intro: (y0) => `Each icicle is a glacier, full at its largest volume since ${y0}. The colour shows its size (blue = large, turquoise = medium, white = small).
        Each drop is 2 % of a glacier's ice: the faster it melts relative to its size, the more often it drips, especially while time is running.
        Click up to three icicles to compare them. Drag them sideways, or onto another one to overlay them.`,
      src: 'Data: GLAMOS 2025, reconstructed before measurements began',
      srcProj: (l, r) => `Projection ${l} (${r}): simplified model after Huss &amp; Hock (2015), not a forecast`,
      melted: y => `melted since ${y}`, ofTotal: 'of total',
      boxTip: (n, p, k) => `${n}: ${p} % melted <small>(${k} km³ of water)</small>`,
      iceAria: (n, g) => `${n} (${g}). Enter selects, arrow keys move.`,
      soundOn: 'Sound on', soundOff: 'Sound off', play: 'Play time-lapse', pause: 'Pause time-lapse',
      panelOpen: 'Open side panel', panelClose: 'Close side panel', back: 'Back',
      outline: 'Outline = largest extent', dashedPale: (a, b) => ` · dashed ${a}, faint ${b}`,
      sparkAria: 'Remaining ice volume over time', measuredFrom: y => `measured from ${y}`, full: '100 % = largest volume',
      stack: 'Overlay', remaining: 'Remaining ice (100 % = largest volume)', reasons: 'Possible reasons (from area and elevation)',
      area: 'Area', maxVol: 'Largest volume', water: 'water', tongue: y => `Tongue since ${y}`, shorter: 'm shorter',
      measured: 'Measured', since: 'since', recon: 'reconstructed', iceIn: y => `Ice in ${y}`,
      leadFew: y => `By ${y}, at least one has hardly lost any ice. Move the timeline further.`,
      leadSame: y => `By ${y}, all lose ice at about the same rate.`,
      leadMore: (y, f, lf, r, sn, ls) => `By ${y}, <b>${f}</b> has lost ${lf}, ${r}\u00a0% more than <b>${sn}</b> (${ls}).`,
      leadMid: (n, p) => ` <b>${n}</b> lies in between at ${p}.`,
      tooLittle: 'too little loss yet for a comparison',
      reconBefore: (n, y) => `${n} reconstructed before ${y}.`,
      why: {
        area: (a, b) => `smaller area (${a} instead of ${b} km²)`,
        hmax: (a, b) => `less elevation: highest point at ${a} instead of ${b} m`,
        hmin: (a, b) => `tongue ends lower (${a} instead of ${b} m)`,
        ela: (a, b) => `higher equilibrium line (${a} instead of ${b} m): less area gaining snow`,
        none: 'no clear differences in area and elevation'
      },
      axIce: 'Remaining ice', axWater: 'Melted ice (all)',
      chartAria: 'Icicles stand for glaciers, the block below for the melted ice volume', title: 'GLACICLES – Swiss glaciers melting'
    }
  };
  const tr = k => TX[LANG][k];

  // ---------- Grössengruppen: drei Blautöne (dunkel = gross, hell = klein) ----------
  const GROUPS = D.groups || ['gross', 'mittel', 'klein'];
  const GI = {
    gross:  { get label() { return tr('grp').gross[0]; }, get range() { return tr('grp').gross[1]; }, color: 'var(--g-gross)',  ice: ['#e2f0ff', '#78acf5', '#1f5cb8'] },
    mittel: { get label() { return tr('grp').mittel[0]; }, get range() { return tr('grp').mittel[1]; }, color: 'var(--g-mittel)', ice: ['#e6fcff', '#74d8ee', '#16809e'] },
    klein:  { get label() { return tr('grp').klein[0]; }, get range() { return tr('grp').klein[1]; }, color: 'var(--g-klein)',  ice: ['#ffffff', '#f1f7fb', '#b4c8d6'] }
  };
  // Linien auf den Zapfen = Volumen: durchgezogen 1 km³, gestrichelt 0,05 km³ Wasser (20 gestrichelte = 1 durchgezogene).
  // Gestrichelte Linien erscheinen nur, wo sie genug Abstand haben (bei Aletsch wären sie zu dicht).
  const LINE_SOLID = 1, LINE_DASH = 0.05, SOLID_FROM = 3;   // Gletscher ab 3 km³: nur durchgezogene, sonst nur gestrichelte Linien
  // Tropfen = Anteil: 1 Tropfen = 1 % des grössten Volumens des Gletschers. Wer prozentual schneller schmilzt, tropft öfter.
  const DROP_FRAC = 0.02, YEARS_PER_SEC = 2.5, IDLE = 0.12;   // 1 Tropfen = 2 %; steht der Zeitstrahl, tropft es nur noch mit 12 % der Rate
  const DASH = ['', '7 4', '2 4'];      // 1., 2., 3. gewählter Gletscher (falls gleiche Gruppe)
  const MAX_SEL = 3;

  // ---------- Geometrie (viewBox-Einheiten) ----------
  const VB = { w: 1200, h: 650 };
  const P = { l: 112, r: 1085, t: 92, b: 600 };
  const W = P.r - P.l; let H = P.b - P.t, HI = H;   // H = Höhe der Wasserskala, HI = Länge der Zapfen
  const DX = 0.085 * W;                 // Tiefe der Wasserblöcke (schräge Projektion)
  const DYf = () => Math.min(0.06 * H, 40);
  const ICE_SHARE = 0.58;               // Anteil der Höhe für die Zapfen; darunter das Wasser. 100 % liegen für beide auf derselben Linie

  const svg = d3.select('#chart').attr('viewBox', `0 0 ${VB.w} ${VB.h}`);

  // Verläufe für durchscheinendes Eis, Wasser und Tropfen
  const defs = svg.append('defs');
  const lg = (id, x1, y1, x2, y2, stops) => {
    const g = defs.append('linearGradient').attr('id', id).attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2);
    stops.forEach(([o, c, a]) => g.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));
  };
  Object.entries(GI).forEach(([k, { ice: [li, mi, dk] }]) => {
    // glasig: Ränder satt, Mitte hell und durchscheinend
    lg('ice-' + k, 0, 0, 1, 0, [[0, dk, .8], [.12, mi, .7], [.35, mi, .45], [.55, li, .32], [.78, mi, .6], [1, dk, .92]]);
    lg('shade-' + k, 0, 0, 1, 0, [[0, dk, 0], [1, dk, .5]]);
    lg('rip-' + k, 0, 0, 1, 0, [[0, dk, .05], [.5, dk, .38], [1, dk, .05]]);
  });
  lg('iceFade', 0, 0, 1, 0, [[0, '#ffffff', 0], [.5, '#ffffff', .6], [1, '#ffffff', 0]]);
  lg('specFade', 0, 0, 0, 1, [[0, '#ffffff', 0], [.25, '#ffffff', .75], [.7, '#ffffff', .45], [1, '#ffffff', 0]]);
  lg('ripHi', 0, 0, 1, 0, [[0, '#ffffff', .1], [.35, '#ffffff', .8], [1, '#ffffff', .15]]);
  lg('waterGrad', 0, 0, 0, 1, [[0, '#c4f0ff', .55], [.15, '#6cc8ec', .5], [.6, '#2f8fc4', .55], [1, '#14527f', .75]]);
  lg('waterSide', 0, 0, 0, 1, [[0, '#8fd6f2', .5], [.5, '#3a8fc0', .55], [1, '#164c74', .8]]);
  lg('waterTop', 0, 0, 0, 1, [[0, '#e8fbff', .30], [.6, '#7fd2f5', .38], [1, '#bfeeff', .55]]);
  lg('waterGlint', 0, 0, 1, 0, [[0, '#ffffff', 0], [.3, '#ffffff', .5], [.55, '#ffffff', .05], [.8, '#ffffff', .4], [1, '#ffffff', 0]]);
  const rg = defs.append('radialGradient').attr('id', 'dropGrad').attr('cx', .42).attr('cy', .62).attr('r', .62);
  [[0, '#eafaff', .35], [.55, '#9fd6f2', .22], [.85, '#d8f4ff', .7], [1, '#ffffff', .95]].forEach(([o, c, a]) =>
    rg.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));

  // ---------- Anordnung: nach Grösse sortiert, in Gruppen ----------
  const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
  const byId = id => G.find(g => g.id === id);
  G.forEach((g, i) => {
    g.seed = hash(i + 3); g.tipOff = 0.3 + 0.4 * hash(i + 1);
    g.drop = { t: hash(i + 7) * 2, state: 'hang', y: 0, vy: 0 };
    g.over = null;                       // id des Zapfens, über den dieser gezogen wurde
  });
  // Ordnen nach … über alle Gletscher (grösster Wert links); Gruppen lassen sich ein- und ausblenden.
  // Die Grösse erkennt man an der Farbe, darum braucht es keine festen Felder je Gruppe.
  const SORTS = {
    area: [null, (g, y) => val(g.area, y)],
    vol:  [null, (g, y) => g.v0 * val(g.f, y)],
    melt: [null, (g, y) => 1 - val(g.f, y)],
    len:  [null, (g, y) => -lenAt(g, y)]
  };
  let sortKey = 'area', manual = false;
  const shown = Object.fromEntries(GROUPS.map(k => [k, true]));
  const isShown = g => shown[g.group];
  const sortedOrder = () => G.slice().sort((a, b) => SORTS[sortKey][1](b, yearTarget) - SORTS[sortKey][1](a, yearTarget)).map(g => g.id);
  let order = null;
  const wts = G.map(g => Math.pow(g.area0, 0.3));
  function computeWidths() {
    const ws = d3.sum(G, (g, i) => isShown(g) ? wts[i] : 0);
    G.forEach((g, i) => { g.w = Math.min(0.15 * W, wts[i] / ws * W * 0.97); });
  }
  computeWidths();
  const freeIds = () => order.filter(id => { const g = byId(id); return isShown(g) && !g.over; });
  function computeX(jump) {
    if (!order) order = sortedOrder();
    const free = freeIds(), used = d3.sum(free, id => byId(id).w);
    const pad = free.length ? (W - used) / free.length : 0;    // Lücke eines weggezogenen Zapfens wird verteilt
    let x = P.l;
    free.forEach(id => { const g = byId(id); g.cxT = x + pad / 2 + g.w / 2; x += g.w + pad; });
    G.forEach(g => { if (g.over) g.cxT = byId(g.over).cxT; if (jump || g.cx == null) g.cx = g.cxT; });
    if (resetBtn) resetBtn.hidden = !(manual || G.some(g => g.over));
  }
  function resort() { order = sortedOrder(); manual = false; G.forEach(g => g.over = null); computeX(); }

  // ---------- Zustand ----------
  let yearTarget = Y0, yearF = Y0, level = 0, sel = [], playing = false, lastStep = 0, projOn = false;
  const Ymax = () => projOn ? Y1 : YO;
  const SC = D.scenarios;
  let scen = 'rcp85';
  G.forEach(g => { g.fh = g.f; g.bah = g.ba; g.areah = g.area; });
  D.meltedH = D.melted;
  function applyScenario(key) {
    scen = key;
    G.forEach(g => { const p = g.proj[key]; g.f = g.fh.concat(p.f); g.ba = g.bah.concat(p.ba); g.area = g.areah.concat(p.area); });
    D.melted = D.meltedH.concat(D.projMelted[key]);
  }
  const SC_TEXT = {
    rcp26: 'Emissionen sinken stark (Strahlungsantrieb ca. +2,6 W/m² bis 2100). Die Gleichgewichtslinie steigt zuerst, flacht nach Jahrhundertmitte ab und sinkt leicht.',
    rcp85: 'Hohe Emissionen ohne wirksame Reduktion. Die Gleichgewichtslinie steigt bis 2100 nahezu linear um rund 500 m.'
  };
  const val = (arr, y) => {
    const c = Math.min(Math.max(y, Y0), Y1) - Y0, i = Math.floor(c), j = Math.min(i + 1, arr.length - 1);
    return arr[i] + (arr[j] - arr[i]) * (c - i);
  };
  const fmt = (n, d = 0) => n.toLocaleString(LANG === 'en' ? 'en-GB' : 'de-CH', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  const pct = x => Math.round(x * 100);
  const P_ = x => pct(x) + '\u00a0%';    // Zahl und % nicht trennen
  const pctS = x => x > 0 && x < 0.01 ? '< 1' : String(pct(x));
  const meltedKm3 = (g, y) => g.v0 * (1 - val(g.f, y));
  const lenAt = (g, y) => { let v = 0; for (const k in g.lengthCum) if (+k <= y) v = g.lengthCum[k]; return v; };
  // geschmolzener Anteil aller eingeblendeten Gletscher (100 % = Summe ihrer grössten Volumen)
  const meltedAll = y => { const s = G.filter(isShown), v = d3.sum(s, g => g.v0); return v ? 1 - d3.sum(s, g => g.v0 * val(g.f, y)) / v : 0; };

  // ---------- Ebenen ----------
  // zwei getrennte Achsen: Eis von oben (0 %) bis zur Mitte (100 %), Wasser von unten (0 %) bis zur Mitte (100 %)
  const axG = svg.append('g').attr('class', 'axis');
  const axTicks = [['ice', 0], ['ice', 0.5], ['ice', 1], ['water', 0], ['water', 0.5]];   // 100 % gilt für Eis und Wasser
  const axisSel = axG.selectAll('g.tk').data(axTicks).join('g').attr('class', 'tk')
    .call(g => { g.append('text').attr('x', P.l - 12).attr('text-anchor', 'end').text(d => `${d[1] * 100} %`); g.append('line').attr('x1', P.l - 6).attr('x2', P.l); });
  const axLines = axG.selectAll('line.axl').data(['ice', 'water']).join('line').attr('class', 'axl');
  const axTitles = axG.selectAll('text.axt').data(['ice', 'water']).join('text').attr('class', 'axt').attr('text-anchor', 'middle');
  const tickY = d => d[0] === 'ice' ? P.t + d[1] * HI : P.b - d[1] * H;
  const nameG = svg.append('g').attr('class', 'names');
  const ceil = svg.append('line').attr('class', 'ceilline');
  const waterG = svg.append('g');
  const rippleG = svg.append('g');
  const ghostG = svg.append('g');
  const icicleG = svg.append('g');
  const markG = svg.append('g');
  const dropG = svg.append('g');

  // Zeichnung füllt den ganzen Bildschirm: Höhe der viewBox folgt dem Seitenverhältnis des Fensters
  function layout() {
    const r = svg.node().getBoundingClientRect();
    if (!r.width || !r.height) return;
    VB.h = Math.max(420, Math.round(VB.w * r.height / r.width));
    P.b = VB.h - 30;
    HI = (P.b - P.t) * ICE_SHARE; H = P.b - P.t - HI;
    svg.attr('viewBox', `0 0 ${VB.w} ${VB.h}`);
    G.forEach(g => { g.L0 = HI; });
    if (icReady) buildShapes();
    ceil.attr('x1', P.l).attr('x2', P.r).attr('y1', P.t - 1).attr('y2', P.t - 1);
    axisSel.select('text').attr('y', d => tickY(d) + 4.5);
    axisSel.select('line').attr('y1', tickY).attr('y2', tickY);
    axLines.attr('x1', P.l).attr('x2', P.l).attr('y1', d => d === 'ice' ? P.t : P.b - H).attr('y2', d => d === 'ice' ? P.t + HI : P.b);
    axTitles.attr('transform', d => `translate(${P.l - 70},${d === 'ice' ? P.t + HI / 2 : P.b - H / 2}) rotate(-90)`).text(d => d === 'ice' ? tr('axIce') : tr('axWater'));
  }
  new ResizeObserver(layout).observe(svg.node());

  // ---------- Wasserblöcke (3D, linienhaft) ----------
  function mkBlock(cls) {
    const g = waterG.append('g').attr('class', 'wblock ' + cls);
    const b = { g, a: P.l, b: P.r, lvl: 0 };
    b.front = g.append('path').attr('fill', 'url(#waterGrad)');
    b.side = g.append('path').attr('class', 'wl').attr('fill', 'url(#waterSide)');
    b.top = g.append('path').attr('class', 'wl').attr('fill', 'url(#waterTop)');
    b.slabG = g.append('g');
    b.frame = g.append('path').attr('class', 'wl').attr('fill', 'none');
    b.lines = g.append('path').attr('class', 'wl thin').attr('fill', 'none');
    b.label = svg.append('text').attr('class', 'waterlabel');
    return b;
  }
  const totB = mkBlock('total');
  // Gewählte Gletscher: je eine Box im Gesamtwasser, ihr Volumen entspricht dem Anteil am gesamten Schmelzwasser
  const boxG = waterG.append('g').attr('class', 'boxes');
  const pp = arr => arr.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');

  function drawBlock(B, now, phase) {
    const a = B.a, b = B.b, DY = DYf(), XF = b - DX, surf = P.b - B.lvl * H;
    const ok = b - a > DX + 30 && B.lvl > 0.003;
    B.g.attr('display', ok ? null : 'none');
    B.surf = surf; B.ok = ok;
    if (!ok) return;
    const wy = (x, z) => REDUCED ? 0 : 2.2 * Math.sin(x * 0.021 + now * 0.0009 + z * 3 + phase) + 1.3 * Math.sin(x * 0.05 - now * 0.0013 + z * 5);
    const fr = [], bk = [];
    for (let x = a; x < XF; x += 18) fr.push([x, surf + wy(x, 0)]);
    fr.push([XF, surf + wy(XF, 0)]);
    for (let x = b; x > a + DX; x -= 18) bk.push([x, surf - DY + wy(x, 1)]);
    bk.push([a + DX, surf - DY + wy(a + DX, 1)]);
    B.front.attr('d', `M${pp(fr)}L${XF},${P.b}L${a},${P.b}Z`);
    B.frame.attr('d', `M${a},${fr[0][1].toFixed(1)}L${a},${P.b}L${XF},${P.b}L${XF},${fr.at(-1)[1].toFixed(1)}`);
    B.side.attr('d', `M${XF},${fr.at(-1)[1].toFixed(1)}L${b},${bk[0][1].toFixed(1)}L${b},${P.b - DY}L${XF},${P.b}Z`);
    B.top.attr('d', `M${pp(fr)}L${pp(bk)}Z`);
    let wl = '';
    [0.3, 0.55, 0.8].forEach(z => {
      const pts = []; for (let x = a + DX * z + 10; x < XF + DX * z - 10; x += 18) pts.push([x, surf - DY * z + wy(x, z)]);
      if (pts.length > 1) wl += 'M' + pp(pts);
    });
    B.lines.attr('d', wl);
  }
  // Beschriftung: grosse Zahl + Textzeilen; im Wasser, wenn genug Platz, sonst darüber
  // inline = erste Textzeile steht auf derselben Zeile wie die grosse Zahl
  function blockLabel(B, big, lines, anchor, inline, above) {
    const x = anchor === 'end' ? B.b - DX - 12 : B.a + 12;
    const nl = lines.length - (inline ? 1 : 0);
    const hgt = 26 + nl * 17, inside = !above && B.lvl * H > hgt + 16;
    // above = gewählte Boxen hängen oben im Wasser: Beschriftung dann unten rechts im Becken
    const y0 = above && B.lvl * H > 50 ? P.b - 16 - nl * 17 : inside ? B.surf + 30 : B.surf - DYf() - 12 - nl * 17;
    B.label.attr('display', B.ok ? null : 'none').attr('text-anchor', anchor).attr('x', x).attr('y', y0);
    const parts = inline ? [big + '\u2002', ...lines] : [big, ...lines];
    B.label.selectAll('tspan').data(parts).join('tspan')
      .attr('x', (d, i) => inline && i === 1 ? null : x)
      .attr('dy', (d, i) => i === 0 || (inline && i === 1) ? 0 : i === 1 ? 20 : 17)
      .attr('class', (d, i) => i === 0 ? 'wbig' : 'wsmall').text(d => d);
    if (inline && anchor === 'end') {   // bei rechtsbündig: Zahl und Text gemeinsam ausrichten
      B.label.selectAll('tspan').filter((d, i) => i === 0).attr('x', null);
      B.label.attr('text-anchor', 'start');
      const w = B.label.selectAll('tspan').filter((d, i) => i < 2).nodes().reduce((m, n) => m + n.getComputedTextLength(), 0);
      B.label.selectAll('tspan').filter((d, i) => i === 0 || i >= 2).attr('x', x - w);
    }
  }

  // ---------- Zapfen ----------
  let icReady = false;
  const ic = icicleG.selectAll('g').data(G, d => d.id).join(enter => {
    const e = enter.append('g');
    const sc = e.append('g').attr('class', 'ice-scaled');
    sc.append('path').attr('class', 'ice-body').attr('fill', d => `url(#ice-${d.group})`);
    sc.append('path').attr('class', 'ice-shade').attr('fill', d => `url(#shade-${d.group})`);
    sc.append('path').attr('class', 'ice-hi').attr('fill', 'url(#iceFade)');
    sc.append('path').attr('class', 'ice-ripsh').attr('fill', d => `url(#rip-${d.group})`);
    sc.append('path').attr('class', 'ice-riphi').attr('fill', 'url(#ripHi)');
    sc.append('path').attr('class', 'ice-spec').attr('fill', 'url(#specFade)');
    sc.append('path').attr('class', 'ice-rim');
    e.append('path').attr('class', 'ice-rings2');
    e.append('path').attr('class', 'ice-rings');
    e.append('path').attr('class', 'ice-outline');     // Umriss des aktuellen Zapfens beim Übereinanderlegen
    e.append('text').attr('class', 'olabel');           // Name beim Übereinanderlegen
    return e;
  })
    .attr('class', 'icicle').attr('tabindex', 0).attr('role', 'button')
    .style('--gc', d => GI[d.group].color)
    .attr('aria-label', d => tr('iceAria')(d.name, GI[d.group].label))
    .on('click', (e, d) => { e.stopPropagation(); toggleSelect(d.id); })
    .on('keydown', (e, d) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSelect(d.id); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); moveInOrder(d, e.key === 'ArrowLeft' ? -1 : 1); }
    })
    .on('pointerenter', (e, d) => showTip(e, d))
    .on('pointermove', (e, d) => showTip(e, d))
    .on('pointerleave', () => tipEl.hidden = true)
    .on('focus', (e, d) => showTip(null, d))
    .on('blur', () => tipEl.hidden = true);
  icReady = true;

  svg.on('click', () => clearSel());
  addEventListener('keydown', e => { if (e.key === 'Escape') clearSel(); });

  const stageEl = document.querySelector('.stage'), tipEl = document.getElementById('tip');
  function showTip(e, d) {
    if (d.dragging) return;
    tipEl.hidden = false;
    tipEl.innerHTML = `${d.name} <span style="color:${GI[d.group].color}">● ${GI[d.group].label}</span>`;
    const r = stageEl.getBoundingClientRect(), sr = svg.node().getBoundingClientRect(), k = sr.width / VB.w;
    if (e) { tipEl.style.left = (e.clientX - r.left) + 'px'; tipEl.style.top = (e.clientY - r.top) + 'px'; }
    else { tipEl.style.left = (sr.left - r.left + d.cx * k) + 'px'; tipEl.style.top = (sr.top - r.top + (P.t + 40) * k) + 'px'; }
  }

  // ---------- Ziehen: die anderen rücken zur Seite. Bleibt der Zapfen über der Mitte eines anderen
  //            stehen (gestrichelter Umriss), liegen beide nach dem Loslassen übereinander. ----------
  const zone = g => Math.max(10, g.w * 0.22);
  function overTarget(d) {
    let best = null, bd = Infinity;
    G.forEach(g => {
      if (g === d || !isShown(g) || g.over) return;
      const dist = Math.abs(g.cxT - d.cx);
      if (dist < zone(g) && dist < bd) { best = g; bd = dist; }
    });
    return best;
  }
  function liveReorder(d) {
    const ids = order.filter(id => id !== d.id);
    const free = ids.filter(id => { const g = byId(id); return isShown(g) && !g.over; });
    const at = free.filter(id => byId(id).cxT < d.cx).length, before = free[at];
    ids.splice(before ? ids.indexOf(before) : ids.length, 0, d.id);
    if (ids.join() !== order.join()) { order = ids; manual = true; computeX(); }
  }
  const dragB = d3.drag().container(svg.node()).clickDistance(5)
    .subject((e, d) => ({ x: d.cx, y: P.t }))
    .on('start', function (e, d) { d.dragging = true; d3.select(this).raise(); tipEl.hidden = true; })
    .on('drag', function (e, d) {
      d.cx = Math.max(P.l, Math.min(P.r, e.x));
      d3.select(this).classed('dragging', true);
      G.forEach(g => { if (g.over === d.id) { g.over = null; computeX(); } });   // was auf diesem lag, bleibt zurück
      const t = overTarget(d);
      ic.classed('target', g => g === t);
      if (!t) { if (d.over) { d.over = null; computeX(); } liveReorder(d); }
    })
    .on('end', function (e, d) {
      d.dragging = false; d3.select(this).classed('dragging', false); ic.classed('target', false);
      const t = overTarget(d);
      d.over = t ? t.id : null;
      if (t) manual = true;
      computeX();
    });
  // Tastatur: Pfeil links/rechts verschiebt den Zapfen
  function moveInOrder(d, dir) {
    const vis = freeIds(), i = vis.indexOf(d.id), j = Math.max(0, Math.min(vis.length - 1, i + dir));
    if (i < 0 || i === j) return;
    const other = vis[j], o = order.filter(id => id !== d.id), k = o.indexOf(other);
    o.splice(dir > 0 ? k + 1 : k, 0, d.id); order = o; manual = true; computeX();
  }
  ic.call(dragB);

  // Form eines Eiszapfens in lokalen Koordinaten (Ursprung = Mitte der Ansatzstelle).
  // Form: glatter, glänzender Zapfen mit waagrechten Wülsten (wie gefrorene Tropfen-Schichten)
  function iceGeometry(g) {
    const w = g.w, L = g.L0, N = 90, tipX = (g.tipOff - 0.5) * w, ph = g.seed * 9;
    const cxu = u => tipX * Math.pow(u, 1.6);
    const tipW = Math.max(1.6, w * 0.045);
    // Wülste: Frequenz und Phase je Gletscher; Abstand wird zur Spitze hin kleiner
    const nb = 7 + Math.round(hash(g.seed * 13) * 4);
    const wob = u => Math.sin(Math.pow(u, 0.8) * nb * Math.PI * 2 + ph + 0.9 * Math.sin(u * 7 + ph * 3));   // unregelmässige Abstände
    const half = u => Math.max(tipW, (w / 2) * Math.pow(1 - u, 1.35) * (1 + Math.min(1, u * 8) * 0.045 * wob(u)));
    const f1 = n => n.toFixed(1);
    const pts = k => d3.range(N + 1).map(i => { const u = i / N; return [cxu(u) + k * half(u), L * u]; });
    const line = d3.line().curve(d3.curveCatmullRom);
    const lft = pts(-1), rgt = pts(1).reverse();
    const body = line(lft) + `Q${f1(tipX)},${f1(L + tipW * 2.2)} ` + f1(rgt[0][0]) + ',' + f1(rgt[0][1]) + line(rgt).replace(/^M[^LC]+/, 'L' + f1(rgt[0][0]) + ',' + f1(rgt[0][1])) + 'Z';
    const band = (a, b, u0, u1) => {
      const m = 40, us = d3.range(m + 1).map(j => u0 + (u1 - u0) * j / m);
      const A = us.map(u => [cxu(u) + half(u) * a, L * u]), B = us.map(u => [cxu(u) + half(u) * b, L * u]).reverse();
      return line(A) + 'L' + line(B).slice(1) + 'Z';
    };
    g._half = half; g._cxu = cxu;
    // waagrechte Glanz- und Schattensicheln an jeder Einschnürung
    let rh = '', rs = '';
    for (let k = 0; k < 200; k++) {
      const u = 0.03 + k * 0.004; if (u > 0.93) break;
      const a = wob(u), b = wob(u + 0.004);
      if (!(a > -0.2 && b <= -0.2) || hash(g.seed * 61 + k) < 0.35) continue;   // nur ein Teil der Einschnürungen glänzt
      const y = L * u, h = half(u) * (0.6 + 0.34 * hash(g.seed * 71 + k)), xc = cxu(u) + (hash(g.seed * 73 + k) - 0.5) * half(u) * 0.5, t = Math.max(0.8, h * (0.05 + 0.08 * hash(g.seed * 79 + k)));
      rh += `M${f1(xc - h)},${f1(y)}Q${f1(xc)},${f1(y + h * 0.42)} ${f1(xc + h)},${f1(y)}Q${f1(xc)},${f1(y + h * 0.42 - 2 * t)} ${f1(xc - h)},${f1(y)}Z`;
      const y2 = y + t * 1.1;
      rs += `M${f1(xc - h)},${f1(y2)}Q${f1(xc)},${f1(y2 + h * 0.42)} ${f1(xc + h)},${f1(y2)}Q${f1(xc)},${f1(y2 + h * 0.42 - 2.4 * t)} ${f1(xc - h)},${f1(y2)}Z`;
    }
    const R = i => hash(g.seed * 97 + i);
    const hx = -0.75 + 0.3 * R(1), hw = 0.18 + 0.2 * R(2);                      // breiter, weicher Glanz
    let spec = '';
    const ns = 1 + Math.round(R(3) * 2);                                           // 1–3 scharfe Lichtkanten
    for (let i = 0; i < ns; i++) {
      const x0 = -0.7 + 1.0 * R(10 + i), sw = 0.07 + 0.1 * R(20 + i), u0 = 0.02 + 0.35 * R(30 + i), u1 = Math.min(0.9, u0 + 0.25 + 0.45 * R(40 + i));
      spec += band(x0, x0 + sw, u0, u1);
    }
    const rx = 0.72 + 0.12 * R(4);
    return { body, hi: band(hx, hx + hw, 0, 0.7 + 0.2 * R(5)), spec, shade: band(0.3 + 0.15 * R(6), 0.98, 0, 0.95), rimR: band(rx, rx + 0.07, 0.05 + 0.2 * R(7), 0.5 + 0.3 * R(8)), rh, rs };
  }
  // Volumenlinien: Abstand = feste Wassermenge (km³), gleich für alle Gletscher. Sie bleiben an ihrem Platz;
  // schmilzt der Zapfen, verschwinden die Linien unterhalb der Spitze.
  function ringPath(g, f, unit, skipEvery) {
    const Ls = g.L0 * f; if (!g._half || Ls < 6) return '';
    const step = g.L0 * unit / g.v0; if (step < 5) return '';      // zu dicht: weglassen
    let d = '';
    for (let k = 1; k * step < Ls - 1; k++) {
      if (skipEvery && k % skipEvery === 0) continue;               // hier liegt schon eine durchgezogene Linie
      const y = k * step, u = y / Ls, h = f * g._half(u), xc = g.cx + f * g._cxu(u);
      if (h < 1.5) continue;
      d += `M${(xc - h * 0.96).toFixed(1)},${(P.t + y).toFixed(1)}Q${xc.toFixed(1)},${(P.t + y + h * 0.5).toFixed(1)} ${(xc + h * 0.96).toFixed(1)},${(P.t + y).toFixed(1)}`;
    }
    return d;
  }
  function buildShapes() {
    ic.each(function (g) {
      const geo = iceGeometry(g), n = d3.select(this);
      n.select('.ice-body').attr('d', geo.body);
      n.select('.ice-shade').attr('d', geo.shade);
      n.select('.ice-hi').attr('d', geo.hi);
      n.select('.ice-riphi').attr('d', geo.rh);
      n.select('.ice-ripsh').attr('d', geo.rs);
      n.select('.ice-spec').attr('d', geo.spec + geo.rimR);
      n.select('.ice-rim').attr('d', geo.body);
      g._ghost = geo.body;
    });
    updateGhosts();
  }
  function updateGhosts() {
    const gs = sel.map(byId);
    ghostG.selectAll('path').data(gs, d => d.id).join('path').attr('class', 'ghost')
      .attr('d', g => g._ghost || '')
      .style('stroke', g => GI[g.group].color).style('fill', g => GI[g.group].color)
      .attr('stroke-dasharray', g => sameGroup(g) ? DASH[sel.indexOf(g.id)] || null : null);
    markG.selectAll('g').data([], d => d.id).join(e => {
      const m = e.append('g').attr('class', 'selmark');
      m.append('circle').attr('r', 10);
      m.append('text').attr('text-anchor', 'middle').attr('dy', 4.5);
      return m;
    }).each(function (g) {
      const m = d3.select(this);
      m.select('circle').style('fill', GI[g.group].color);
      m.select('text').text(sel.indexOf(g.id) + 1);
    });
  }

  // ---------- Ton: ein Tropfen = ein Klang (Web Audio, synthetisch) ----------
  [...G].sort((a, b) => b.v0 - a.v0).forEach((g, r) => {
    const idx = Math.floor(r * 10 / G.length);
    g.pitch = 150 * Math.pow(2, ([0, 2, 4, 7, 9][idx % 5] + 12 * Math.floor(idx / 5)) / 12);
  });
  let ac = null, master = null, verb = null, soundOn = true, lastPlink = 0;
  function initAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 2.8), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb = ac.createConvolver(); verb.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.7; verb.connect(wet); wet.connect(master);
  }
  function plink(g, size) {
    if (!soundOn || !ac || ac.state !== 'running') return;
    const now = ac.currentTime; if (now - lastPlink < 0.09) return; lastPlink = now;
    const f0 = g.pitch * (0.92 + Math.random() * 0.16), vol = 0.22 * (0.7 + 0.3 * Math.min(1, size / 5));
    const out = ac.createGain(); out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(vol, now + 0.004);
    out.gain.exponentialRampToValueAtTime(vol * 0.35, now + 0.05);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    // Blase im Wasser: Sinus, der in ~60 ms um gut eine Oktave steigt
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f0 * 2.4, now + 0.06);
    o.frequency.exponentialRampToValueAtTime(f0 * 2.7, now + 0.2);
    // weicher Aufprall: kurzes, tiefes Rauschen
    const nb = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.03), ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd.length, 3);
    const ns = ac.createBufferSource(); ns.buffer = nb;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const ng = ac.createGain(); ng.gain.value = 0.5;
    ns.connect(lp); lp.connect(ng); ng.connect(out); ns.start(now);
    o.connect(out); o.start(now); o.stop(now + 0.3);
    let node = out;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = ((g.cx - P.l) / W) * 1.6 - 0.8; out.connect(p); node = p; }
    node.connect(master);
    const send = ac.createGain(); send.gain.value = 0.9; node.connect(send); send.connect(verb);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { if (soundOn) initAudio(); }, { passive: true }));
  let soundBtn = document.getElementById('sound');
  if (!soundBtn) {
    soundBtn = document.createElement('button');
    soundBtn.id = 'sound'; soundBtn.className = 'soundbtn'; soundBtn.type = 'button';
    soundBtn.setAttribute('aria-pressed', 'true');
    (document.querySelector('.card') || document.body).appendChild(soundBtn);
  }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; if (soundOn) initAudio();
    soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.textContent = soundOn ? tr('soundOn') : tr('soundOff');
  });

  // ---------- Animation ----------
  const ripples = [], splashes = [], falls = [];
  // Tropfenform: Kugel mit Radius r (Breite rx), Hals/Spitze der Länge neck nach oben
  function dropPath(rx, r, neck) {
    const t = -(r + neck), f = v => v.toFixed(2);
    return `M0,${f(t)}C${f(rx * 0.18)},${f(t + neck * 0.55)} ${f(rx)},${f(-r * 0.55)} ${f(rx)},0` +
      `A${f(rx)},${f(r)} 0 0 1 ${f(-rx)},0C${f(-rx)},${f(-r * 0.55)} ${f(-rx * 0.18)},${f(t + neck * 0.55)} 0,${f(t)}Z`;
  }
  // gestrichelt nur, wenn ein anderer gewählter Gletscher dieselbe Farbe hat
  const sameGroup = g => sel.filter(id => byId(id).group === g.group).length > 1;
  function boxTip(ev, g) {
    tipEl.hidden = false;
    tipEl.innerHTML = tr('boxTip')(g.name, pct(1 - val(g.f, yearF)), fmt(meltedKm3(g, yearF), 2));
    const r = stageEl.getBoundingClientRect();
    tipEl.style.left = (ev.clientX - r.left) + 'px'; tipEl.style.top = (ev.clientY - r.top) + 'px';
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const ease = r => REDUCED ? 1 : 1 - Math.exp(-dt * r);

    if (playing && now - lastStep > 400) {
      lastStep = now;
      if (yearTarget >= Ymax()) setPlaying(false); else setYear(yearTarget + 1);
    }
    yearF += (yearTarget - yearF) * ease(3);
    if (Math.abs(yearTarget - yearF) < 0.002) yearF = yearTarget;
    G.forEach(g => { if (!g.dragging) g.cx += (g.cxT - g.cx) * ease(8); });

    // Wasser: ein Block für alle
    const gsel = sel.map(byId), n = gsel.length;
    level += (meltedAll(yearF) - level) * ease(1.8);
    totB.lvl = level;
    drawBlock(totB, now, 0);
    const yr = Math.round(yearF), totKm3 = d3.sum(G.filter(isShown), h => meltedKm3(h, yearF));
    const shareOf = g => totKm3 > 0 ? meltedKm3(g, yearF) / totKm3 : 0;
    blockLabel(totB, `${pct(level)} %`, [tr('melted')(Y0)], 'end', true, n > 0);

    // Boxen der gewählten Gletscher: volle Tiefe des Beckens, Breite × Höhe = Anteil × Vorderfläche,
    // also Volumen der Box / Volumen des Wassers = Anteil am gesamten Schmelzwasser. Oben bündig mit der Oberfläche.
    // Start: Breite und Höhe je √Anteil; passen die Boxen nicht nebeneinander, werden sie schmaler und höher.
    const DY = DYf(), fw = totB.b - DX - totB.a, s0 = totB.surf, lvlH = totB.lvl * H;
    const bx = totB.ok ? gsel.map((g, k) => { const sh = Math.max(0, shareOf(g)), q = Math.sqrt(sh); return { g, k, sh, w: q * fw, h: q * lvlH }; }) : [];
    const room = fw - 4 - 6 * Math.max(0, bx.length - 1), sumW = d3.sum(bx, p => p.w);
    if (sumW > room) {
      const kf = room / sumW;
      bx.forEach(p => { p.h = Math.min(lvlH, p.h / kf); p.w = p.h > 0 ? p.sh * fw * lvlH / p.h : 0; });
    }
    bx.forEach(p => { p.x = (p.g.tipX ?? p.g.cx) - p.w / 2; });
    const byX = bx.slice().sort((p, q) => p.x - q.x), lo = totB.a + 2, hi = totB.a + fw - 2;
    byX.forEach((p, i) => { const m = i ? byX[i - 1].x + byX[i - 1].w + 6 : lo; if (p.x < m) p.x = m; });     // nebeneinander, ohne Überlappung
    for (let i = byX.length - 1; i >= 0; i--) { const m = i < byX.length - 1 ? byX[i + 1].x - 6 : hi; if (byX[i].x + byX[i].w > m) byX[i].x = m - byX[i].w; }
    bx.forEach(p => { const g = p.g; g.bx = g.bx == null ? p.x : g.bx + (p.x - g.bx) * ease(6); p.x = g.bx; });
    boxG.selectAll('g.box').data(bx, p => p.g.id).join(e => {
      const b = e.append('g').attr('class', 'box');
      b.append('path').attr('class', 'bside'); b.append('path').attr('class', 'btop'); b.append('path').attr('class', 'bfront');
      b.append('text').attr('class', 'blabel');
      b.select('.bfront')
        .on('click', ev => ev.stopPropagation())
        .on('pointerenter pointermove', (ev, p) => boxTip(ev, p.g))
        .on('pointerleave', () => tipEl.hidden = true);
      return b;
    }).each(function (p) {
      const b = d3.select(this), { x, w, h } = p, dx = DX, dy = DY, c = GI[p.g.group].color, f = n2 => n2.toFixed(1);
      b.style('--gc', c);
      b.selectAll('.bfront,.btop,.bside').attr('stroke-dasharray', sameGroup(p.g) ? DASH[p.k] || null : null);
      b.select('.bfront').attr('d', `M${f(x)},${f(s0)}h${f(w)}v${f(h)}h${f(-w)}Z`);
      b.select('.btop').attr('d', `M${f(x)},${f(s0)}l${f(dx)},${f(-dy)}h${f(w)}l${f(-dx)},${f(dy)}Z`);
      b.select('.bside').attr('d', `M${f(x + w)},${f(s0)}l${f(dx)},${f(-dy)}v${f(h)}l${f(-dx)},${f(dy)}Z`);
      const inside = w > 96 && h > 30, txt = `${pctS(p.sh)} % ${tr('ofTotal')}`;
      const lab = n > 1 ? `${pctS(p.sh)} %` : txt;
      const toRight = !inside && x + lab.length * 7 > totB.b - DX;     // am rechten Rand rechtsbündig, damit nichts abgeschnitten wird
      b.select('.blabel').text(lab)
        .attr('x', inside ? x + w / 2 : toRight ? x + w : x).attr('y', inside ? s0 + h / 2 + 5 : s0 + h + 18)
        .attr('text-anchor', inside ? 'middle' : toRight ? 'end' : 'start');
    });

    // Zapfen
    ic.attr('display', g => !isShown(g) || val(g.f, yearF) < 0.004 ? 'none' : null)
      .classed('sel', g => sel.includes(g.id)).classed('overlaid', g => !!g.over || G.some(h => h.over === g.id));
    ic.select('.ice-scaled').attr('transform', g => `translate(${g.cx.toFixed(1)},${P.t}) scale(${Math.max(val(g.f, yearF), 0.0001)})`);
    ic.select('.ice-rings').attr('d', g => g.v0 >= SOLID_FROM ? ringPath(g, val(g.f, yearF), LINE_SOLID) : '');
    ic.select('.ice-rings2').attr('d', g => g.v0 < SOLID_FROM ? ringPath(g, val(g.f, yearF), LINE_DASH) : '');
    const stacked = g => !!g.over || G.some(h => h.over === g.id);
    ic.select('.ice-outline').attr('d', g => stacked(g) ? g._ghost : null)
      .attr('transform', g => `translate(${g.cx.toFixed(1)},${P.t}) scale(${Math.max(val(g.f, yearF), 0.0001)})`);
    ic.select('.olabel').attr('display', g => stacked(g) ? null : 'none')
      .attr('x', g => (g.tipX ?? g.cx) + (g.over ? 8 : -8)).attr('y', g => (g.tipY ?? P.t) + 4)
      .attr('text-anchor', g => g.over ? 'start' : 'end').text(g => g.name);
    svg.classed('has-sel', sel.length > 0);
    nameG.selectAll('text').data(G.filter(g => isShown(g) && !g.over), g => g.id).join('text').attr('class', 'gname')
      .style('fill', g => GI[g.group].color).classed('on', g => sel.includes(g.id))
      .attr('transform', g => `translate(${(g.cx - 4).toFixed(1)},${P.t - 9}) rotate(-24)`).text(g => g.name);
    ghostG.selectAll('path').attr('transform', g => `translate(${g.cx.toFixed(1)},${P.t})`);
    markG.selectAll('g').attr('transform', g => `translate(${g.cx.toFixed(1)},${P.t + 16})`);

    // Tropfen: ein Tropfen = DROP_KM3 Schmelzwasser. Am Zapfen wächst er im Takt der Schmelzrate und fällt, wenn er voll ist.
    const B = totB, XF = B.b - DX;
    for (const g of G) {
      const f = val(g.f, yearF), s = g.drop, L = g.L0 * f;
      g.tipX = g.cx + f * (g.tipOff - 0.5) * g.w; g.tipY = P.t + L;
      g.show = false;
      const lossKm3 = Math.max(0, -val(g.ba, yearF) * val(g.area, yearF) / 1000);   // km³ Wasser pro Jahr
      if (REDUCED || g.dragging || f < 0.01 || !isShown(g) || !B.ok || lossKm3 <= 0) { s.acc = Math.min(s.acc || 0, 0.99); continue; }
      const moving = playing || Math.abs(yearTarget - yearF) > 0.05;
      s.acc = (s.acc || 0) + lossKm3 / g.v0 * YEARS_PER_SEC / DROP_FRAC * dt * (moving ? 1 : IDLE);
      let spawned = 0;
      while (s.acc >= 1 && spawned < 3) {
        s.acc -= 1; spawned++;
        const zlo = Math.max(0, (g.tipX - XF) / DX), zhi = Math.min(1, (g.tipX - B.a) / DX, (B.surf - g.tipY - 10) / DY);
        if (zhi < zlo || g.tipX < B.a || g.tipX > B.b) continue;
        falls.push({ g, x: g.tipX, y: g.tipY + 5 + spawned * 6, vy: 40 * spawned, z: zlo + Math.random() * (zhi - zlo), r: 4.6 });
      }
      s.acc = Math.min(s.acc, 1);
      s.r = 1.2 + 3.6 * s.acc; g.show = s.acc > 0.08;
      s.cy = g.tipY + s.r * (0.6 + 0.9 * s.acc);
    }
    for (const d of falls) {
      d.vy += 650 * dt; d.y += d.vy * dt;
      const land = totB.surf - DYf() * d.z;
      if (d.y >= land) {
        d.done = true; ripples.push({ x: d.x, y: land, z: d.z, age: 0 }); plink(d.g, d.r);
        if (!REDUCED) for (let q = 0; q < 2; q++) {
          const a = -Math.PI / 2 + (q - 0.5) * 0.6 + (Math.random() - 0.5) * 0.3, v = 30 + Math.random() * 30;
          splashes.push({ x: d.x, y: land, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.2, r: 0.5 + Math.random() * 0.5, age: 0 });
        }
      }
    }
    for (let i = falls.length - 1; i >= 0; i--) if (falls[i].done) falls.splice(i, 1);
    while (ripples.length > 60) ripples.shift();
    while (splashes.length > 160) splashes.shift();
    // Tropfen als Tropfenform: hängend mit Hals an der Spitze, fallend mit kurzem Schweif
    const dropData = G.filter(g => g.show).map(g => ({ key: 'h' + g.id, x: g.tipX, y: g.drop.cy, r: g.drop.r, neck: Math.max(0, g.drop.cy - g.drop.r - g.tipY), fall: false }))
      .concat(falls.map((d, i) => ({ key: 'f' + i, x: d.x, y: d.y, r: d.r * (1 - 0.2 * d.z), neck: d.r * (0.9 + Math.min(1.6, d.vy / 500)), fall: true })));
    dropG.selectAll('g.drop').data(dropData, d => d.key).join(e => {
      const d = e.append('g').attr('class', 'drop');
      d.append('path').attr('class', 'dbody').attr('fill', 'url(#dropGrad)');
      d.append('ellipse').attr('class', 'dhi');
      return d;
    }).each(function (d) {
      d3.select(this).attr('transform', `translate(${d.x.toFixed(1)},${d.y.toFixed(1)})`);
      d3.select(this).select('.dbody').attr('d', dropPath(d.r * (d.fall ? 0.92 : 1), d.r, d.neck));
      d3.select(this).select('.dhi').attr('cx', -d.r * 0.38).attr('cy', -d.r * 0.15).attr('rx', d.r * 0.2).attr('ry', d.r * 0.38);
    });
    // Spritzer beim Aufprall
    for (const p of splashes) { p.age += dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    while (splashes.length && splashes[0].age > 0.3) splashes.shift();
    dropG.selectAll('circle.splash').data(splashes).join('circle').attr('class', 'splash')
      .attr('cx', p => p.x).attr('cy', p => p.y).attr('r', p => p.r).attr('opacity', p => 0.6 * (1 - p.age / 0.3));

    for (const r of ripples) r.age += dt;
    while (ripples.length && ripples[0].age > 1.1) ripples.shift();
    rippleG.selectAll('ellipse').data(ripples).join('ellipse').attr('class', 'ripple')
      .attr('cx', r => r.x).attr('cy', r => r.y).attr('rx', r => (3 + r.age * 14) * (1 - 0.25 * r.z)).attr('ry', r => (0.8 + r.age * 2.5) * (1 - 0.25 * r.z))
      .attr('opacity', r => 0.45 * (1 - r.age / 1.1));

    requestAnimationFrame(frame);
  }

  // ---------- Hilfsfunktion: Element anlegen, falls es in der index.html fehlt ----------
  const card = document.querySelector('.card') || document.body;
  const ensure = (id, make) => document.getElementById(id) || Object.assign(make(), { id });

  // ---------- Werkzeugleiste: Ordnen nach, Grössengruppen ein-/ausblenden, Anordnung zurücksetzen ----------
  const toolbar = ensure('toolbar', () => {
    const d = document.createElement('div'); d.className = 'toolbar'; d.setAttribute('role', 'toolbar'); d.setAttribute('aria-label', 'Ordnen und Gruppen');
    stageEl.insertBefore(d, svg.node()); return d;
  });
  let resetBtn = null;
  function renderToolbar() {
    toolbar.innerHTML = `<div class="ctl"><span id="sortLbl">${tr('sortBy')}</span>
      <div class="dd"><button type="button" class="dd-btn" id="sortBtn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="sortLbl sortBtn">${tr('sorts')[sortKey]}</button>
      <ul class="dd-list" role="listbox" aria-labelledby="sortLbl" hidden>${Object.keys(SORTS).map(k => `<li role="option" tabindex="-1" data-k="${k}" aria-selected="${k === sortKey}">${tr('sorts')[k]}</li>`).join('')}</ul></div></div>
      <div class="gchips" role="group" aria-label="${tr('groupsAria')}">${GROUPS.map(k =>
        `<button type="button" class="gchip" data-g="${k}" aria-pressed="${shown[k]}" style="--c:${GI[k].color}"><i></i>${GI[k].label} <small>${GI[k].range}</small></button>`).join('')}</div>
      <div class="lineleg" aria-label="${tr('legend')}">
        <span><svg viewBox="0 0 30 10" aria-hidden="true"><path d="M2,3Q15,9 28,3" class="lg-solid"/></svg>${tr('lgSolid')(fmt(LINE_SOLID))}</span>
        <span><svg viewBox="0 0 30 10" aria-hidden="true"><path d="M2,3Q15,9 28,3" class="lg-dash"/></svg>${tr('lgDash')(fmt(LINE_DASH, 2))}</span>
        <span><svg viewBox="0 0 12 16" aria-hidden="true" class="lg-drop"><path d="M6,1C6,1 1.5,8 1.5,11a4.5,4.5 0 0 0 9,0C10.5,8 6,1 6,1z"/></svg>${tr('lgDrop')}</span>
      </div>
      <button type="button" class="btn" id="resetOrder" hidden>${tr('reset')}</button>
      <div class="langsw" role="group" aria-label="Sprache / Language">${['de', 'en'].map(l => `<button type="button" data-l="${l}" aria-pressed="${l === LANG}">${l.toUpperCase()}</button>`).join('')}</div>`;
    resetBtn = document.getElementById('resetOrder');
    resetBtn.hidden = !(manual || G.some(g => g.over));
    resetBtn.addEventListener('click', resort);
    const ddBtn = document.getElementById('sortBtn'), ddList = toolbar.querySelector('.dd-list'), opts = [...ddList.children];
    const ddOpen = open => {
      ddList.hidden = !open; ddBtn.setAttribute('aria-expanded', open);
      if (open) (opts.find(o => o.dataset.k === sortKey) || opts[0]).focus();
    };
    const pick = k => { sortKey = k; ddOpen(false); renderToolbar(); resort(); document.getElementById('sortBtn').focus(); };
    ddBtn.addEventListener('click', e => { e.stopPropagation(); ddOpen(ddList.hidden); });
    ddBtn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ddOpen(true); } });
    opts.forEach((o, i) => {
      o.addEventListener('click', e => { e.stopPropagation(); pick(o.dataset.k); });
      o.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); opts[Math.min(opts.length - 1, i + 1)].focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); opts[Math.max(0, i - 1)].focus(); }
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(o.dataset.k); }
        if (e.key === 'Escape' || e.key === 'Tab') { e.stopPropagation(); ddOpen(false); if (e.key === 'Escape') ddBtn.focus(); }
      });
    });
    document.addEventListener('click', () => ddOpen(false), { once: true });
    toolbar.querySelectorAll('.langsw button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.l)));
    toolbar.querySelectorAll('.gchip').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.dataset.g;
      if (shown[k] && GROUPS.filter(q => shown[q]).length === 1) return;   // mindestens eine Gruppe bleibt
      shown[k] = !shown[k]; btn.setAttribute('aria-pressed', shown[k]);
      G.forEach(g => { if (g.over && (!isShown(g) || !isShown(byId(g.over)))) g.over = null; });
      sel = sel.filter(id => isShown(byId(id)));
      computeWidths(); buildShapes(); computeX(); afterSelect();
    }));
  }
  renderToolbar();

  // ---------- Zeitstrahl ----------
  const yearEl = document.getElementById('year'), bubble = document.getElementById('yearBubble');
  const trackEl = document.querySelector('.track'), obsMark = document.getElementById('obsMark');
  const endStart = document.querySelector('.end.start'), endFinish = document.querySelector('.end.finish');
  const THUMB = 22;
  yearEl.min = Y0; yearEl.max = Ymax();
  if (endStart) endStart.textContent = Y0;

  const projCtl = ensure('projCtl', () => { const d = document.createElement('div'); d.className = 'projctl'; trackEl.appendChild(d); return d; });
  function renderProjCtl() {
    projCtl.innerHTML = `<span class="lbl">${tr('projTo')(Y1)}</span>` +
      Object.keys(SC).map(k => `<button type="button" class="opt" data-s="${k}" aria-pressed="false"><b>${tr('scen')[k]}</b> · ${SC[k].rcp}</button>`).join('') +
      `<button type="button" class="opt off" id="projOff">${tr('hide')}</button>`;
    projCtl.querySelectorAll('.opt[data-s]').forEach(btn => btn.addEventListener('click', () => {
      if (!projOn) setProjection(true, btn.dataset.s); else setScenario(btn.dataset.s);
    }));
    projCtl.querySelector('#projOff').addEventListener('click', () => setProjection(false));
  }
  renderProjCtl();

  function placeLabels() {
    const w = yearEl.clientWidth, span = Ymax() - Y0, x = p => THUMB / 2 + p * (w - THUMB);
    bubble.style.left = x((yearTarget - Y0) / span) + 'px';
    obsMark.style.left = x((YO - Y0) / span) + 'px';
    trackEl.style.setProperty('--obs', projOn ? x((YO - Y0) / span) + 'px' : '100%');
  }
  function setYear(y) {
    yearTarget = Math.max(Y0, Math.min(Ymax(), Math.round(y))); yearEl.value = yearTarget;
    bubble.innerHTML = yearTarget + (yearTarget > YO ? `<small>${tr('proj')} · ${SC[scen].rcp}</small>` : '');
    obsMark.textContent = tr('obsUntil')(YO);
    placeLabels(); updatePanel();
    // solange nicht von Hand verschoben wurde, folgt die Reihenfolge dem gewählten Jahr
    if (order && !manual && !G.some(g => g.over)) { const o = sortedOrder(); if (o.join() !== order.join()) { order = o; computeX(); } }
  }
  function syncProjCtl() {
    projCtl.classList.toggle('on', projOn);
    projCtl.querySelectorAll('.opt[data-s]').forEach(btn => btn.setAttribute('aria-pressed', projOn && btn.dataset.s === scen));
  }
  function setProjection(on, key) {
    if (key) applyScenario(key);
    projOn = on; yearEl.max = Ymax();
    if (endFinish) endFinish.textContent = Ymax();
    obsMark.style.display = on ? '' : 'none';
    syncProjCtl();
    setYear(Math.min(yearTarget, Ymax()));
    buildPanel(); updatePanel();
  }
  function setScenario(key) { applyScenario(key); syncProjCtl(); setYear(yearTarget); buildPanel(); updatePanel(); }
  yearEl.addEventListener('input', () => { setPlaying(false); setYear(+yearEl.value); });
  yearEl.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setPlaying(false); stepYear(1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setPlaying(false); stepYear(-1); }
  });
  addEventListener('resize', placeLabels);

  // Scrollen über der Zeichnung bewegt das Jahr; am Ende der Messungen weiterscrollen blendet die Projektion ein.
  let wheelAcc = 0, overAcc = 0;
  function stepYear(n) {
    const t = yearTarget + n;
    if (t > YO && !projOn) {
      overAcc += n; setYear(YO);
      if (overAcc >= 8) { overAcc = 0; setProjection(true, scen); setYear(YO + 1); }
    } else { overAcc = 0; setYear(t); }
  }
  const playBtn = document.getElementById('play'), playIcon = document.getElementById('playIcon');
  function setPlaying(on) {
    playing = on; lastStep = performance.now();
    playIcon.setAttribute('d', on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z');
    playBtn.setAttribute('aria-label', on ? tr('pause') : tr('play'));
  }
  playBtn.addEventListener('click', () => { if (!playing && yearTarget >= Ymax()) setYear(Y0); setPlaying(!playing); });

  // ---------- Seitenleiste ein-/ausklappen ----------
  const ptoggle = ensure('ptoggle', () => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ptoggle';
    b.setAttribute('aria-controls', 'panel'); b.setAttribute('aria-expanded', 'true');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    card.appendChild(b); return b;
  });
  ptoggle.addEventListener('click', () => {
    const closed = card.classList.toggle('closed');
    ptoggle.setAttribute('aria-expanded', !closed);
    ptoggle.setAttribute('aria-label', closed ? tr('panelOpen') : tr('panelClose'));
  });

  // ---------- Kopfzeile: Titel und Kurzinfo über der Grafik ----------
  const intro = ensure('intro', () => {
    const h = document.createElement('header'); h.className = 'intro';
    stageEl.insertBefore(h, stageEl.firstChild); return h;
  });
  function renderIntro() {
    document.title = tr('title'); document.documentElement.lang = LANG;
    svg.attr('aria-label', tr('chartAria'));
    intro.innerHTML = `<h1>GLACICLES</h1>
      <p>${tr('intro')(Y0)}</p>
      <p class="src">${tr('src')}${projOn ? ` · ${tr('srcProj')(tr('scen')[scen], SC[scen].rcp)}` : ''}</p>`;
  }
  // Sprache umschalten: alles neu beschriften
  function setLang(l) {
    LANG = l === 'en' ? 'en' : 'de';
    try { localStorage.setItem('glacicles-lang', LANG); } catch (e) {}
    renderToolbar(); renderProjCtl(); syncProjCtl(); setYear(yearTarget); buildPanel(); updatePanel();
    soundBtn.textContent = soundOn ? tr('soundOn') : tr('soundOff');
    setPlaying(playing); setPanelOpen(sel.length > 0);
    ic.attr('aria-label', d => tr('iceAria')(d.name, GI[d.group].label));
    axTitles.text(d => d === 'ice' ? tr('axIce') : tr('axWater'));
  }

  // ---------- Auswahl: 1 Gletscher = Fokus, 2–3 Gletscher = Vergleich ----------
  const panel = d3.select('#panel');
  function toggleSelect(id) {
    const i = sel.indexOf(id);
    if (i >= 0) sel.splice(i, 1); else { sel.push(id); if (sel.length > MAX_SEL) sel.shift(); }
    afterSelect();
  }
  function clearSel() { if (sel.length) { sel = []; afterSelect(); } }
  function setPanelOpen(open) {
    card.classList.toggle('closed', !open);
    card.classList.toggle('nosel', sel.length === 0);
    ptoggle.setAttribute('aria-expanded', open);
    ptoggle.setAttribute('aria-label', open ? tr('panelClose') : tr('panelOpen'));
  }
  let lastN = -1;
  function afterSelect() {
    tipEl.hidden = true; buildPanel(); updatePanel(); updateGhosts();
    if ((sel.length > 0) !== (lastN > 0)) setPanelOpen(sel.length > 0);   // öffnet beim ersten Klick, schliesst ohne Auswahl
    lastN = sel.length;
  }

  const badge = (t, tip) => `<span class="badge"${tip ? ` title="${tip}"` : ''}>${t}</span>`;
  const chip = g => `<span class="chip" style="--gc:${GI[g.group].color}">${GI[g.group].label}</span>`;
  const obsStart = g => Math.min(...g.obsYears);
  const SX = [4, 256], SY = [78, 20];

  function buildPanel() {
    panel.html('');
    const Ym = Ymax();
    renderIntro();
    if (sel.length === 0) return;
    if (sel.length === 1) {
      const g = byId(sel[0]);
      panel.html(`
        <button class="close" type="button" id="closeBtn">${tr('back')}</button>
        <h2>${g.name}</h2>
        <p>${chip(g)}</p>
        <svg class="spark" id="spark" viewBox="0 0 260 96" role="img" aria-label="${tr('sparkAria')}"></svg>
        <p class="small"><i class="ghost-key" style="--gc:${GI[g.group].color}"></i>${tr('outline')}${projOn ? tr('dashedPale')(SC[scen].rcp, SC[scen === 'rcp85' ? 'rcp26' : 'rcp85'].rcp) : ''}</p>
        <dl id="facts"></dl>`);
      document.getElementById('closeBtn').addEventListener('click', clearSel);
      const s = d3.select('#spark'), sx = d3.scaleLinear([Y0, Ym], SX), sy = d3.scaleLinear([0, 1], SY);
      const os = obsStart(g);
      if (os > Y0) s.append('line').attr('class', 'mark').attr('x1', sx(os)).attr('x2', sx(os)).attr('y1', 4).attr('y2', 78).attr('stroke-dasharray', '2 3');
      if (projOn) s.append('line').attr('class', 'mark').attr('x1', sx(YO)).attr('x2', sx(YO)).attr('y1', 4).attr('y2', 78);
      s.append('line').attr('class', 'base').attr('x1', 4).attr('x2', 256).attr('y1', 78).attr('y2', 78);
      const idxEnd = Math.min(YO, Ym) - Y0;
      s.append('path').attr('d', d3.line().x((d, i) => sx(Y0 + i)).y(d => sy(d))(g.f.slice(0, idxEnd + 1))).attr('fill', 'none').attr('stroke-width', 2);
      if (projOn) {
        const other = scen === 'rcp85' ? 'rcp26' : 'rcp85', line = d3.line().x((d, i) => sx(YO + i)).y(d => sy(d));
        s.append('path').attr('d', line(g.fh.slice(-1).concat(g.proj[other].f))).attr('fill', 'none').attr('stroke-width', 1.5).attr('stroke-dasharray', '2 3').style('stroke', 'var(--muted)');
        s.append('path').attr('d', line(g.f.slice(YO - Y0, Ym - Y0 + 1))).attr('fill', 'none').attr('stroke-width', 2).attr('stroke-dasharray', '4 3');
      }
      if (os > Y0) s.append('text').attr('x', sx(os) > 170 ? sx(os) - 4 : sx(os) + 4).attr('text-anchor', sx(os) > 170 ? 'end' : 'start').attr('y', 74).text(tr('measuredFrom')(os));
      s.append('text').attr('x', 4).attr('y', 92).text(Y0);
      s.append('text').attr('x', 256).attr('y', 92).attr('text-anchor', 'end').text(Ym);
      s.append('text').attr('x', 256).attr('y', 11).attr('text-anchor', 'end').text(tr('full'));
      s.append('circle').attr('id', 'sparkDot').attr('r', 6).style('fill', GI[g.group].color);
      s.node()._sx = sx; s.node()._sy = sy;
      return;
    }
    // ----- Vergleich (2–3) -----
    const gs = sel.map(byId);
    panel.html(`
      <button class="close top" type="button" id="closeBtn">${tr('back')}</button>
      <h2 class="cmpnames">${gs.map((g, k) => `<span class="cn">${g.name} ${chip(g)}</span>`).join('')}</h2>
      <p class="lead" id="cmpLead"></p>
      <button type="button" class="btn stackbtn" id="stackBtn" aria-pressed="false">${tr('stack')}</button>
      <h3>${tr('remaining')}</h3>
      <svg class="spark" id="spark1" viewBox="0 0 260 96" role="img" aria-label="Verbleibendes Eis der gewählten Gletscher"></svg>
      <h3>${tr('reasons')}</h3>
      <ul class="why" id="cmpWhy"></ul>
      <p class="small" id="cmpRec"></p>`);
    document.getElementById('closeBtn').addEventListener('click', clearSel);
    // Übereinanderlegen: alle gewählten auf die Position des ersten
    const stackBtn = document.getElementById('stackBtn'), stacked = () => gs.slice(1).every(g => g.over === gs[0].id);
    stackBtn.setAttribute('aria-pressed', stacked());
    stackBtn.addEventListener('click', () => {
      const on = !stacked();
      G.forEach(g => { if (g.over === gs[0].id || gs.includes(g)) g.over = null; });
      if (on) gs.slice(1).forEach(g => { G.forEach(h => { if (h.over === g.id) h.over = null; }); g.over = gs[0].id; });
      stackBtn.setAttribute('aria-pressed', on); computeX();
    });
    const col = gs.map(g => GI[g.group].color);
    const sx = d3.scaleLinear([Y0, Ym], SX);
    const s1 = d3.select('#spark1'), sy1 = d3.scaleLinear([0, 1], SY);
    s1.append('line').attr('class', 'base').attr('x1', 4).attr('x2', 256).attr('y1', 78).attr('y2', 78);
    if (projOn) s1.append('line').attr('class', 'mark').attr('x1', sx(YO)).attr('x2', sx(YO)).attr('y1', 4).attr('y2', 78);
    gs.forEach((g, k) => {
      s1.append('path').attr('d', d3.line().x((d, i) => sx(Y0 + i)).y(d => sy1(d))(g.f.slice(0, Ym - Y0 + 1))).attr('fill', 'none').attr('stroke-width', 2).attr('stroke-dasharray', DASH[k] || null).style('stroke', col[k]);
    });
    gs.forEach((g, k) => s1.append('circle').attr('class', 'dot').attr('r', 5).style('fill', col[k]));
    s1.append('text').attr('x', 4).attr('y', 92).text(Y0); s1.append('text').attr('x', 256).attr('y', 92).attr('text-anchor', 'end').text(Ym);
    s1.node()._sx = sx; s1.node()._sy = sy1;
  }

  // Mögliche Einflüsse aus Fläche und Höhenlage (F = schneller schmelzender, S = langsamerer)
  function whyList(F, S) {
    const out = [];
    const w = tr('why');
    if (F.area0 < 0.8 * S.area0) out.push(w.area(fmt(F.area0, 1), fmt(S.area0, 1)));
    if (F.elev.hmax < S.elev.hmax - 150) out.push(w.hmax(fmt(F.elev.hmax), fmt(S.elev.hmax)));
    if (F.elev.hmin < S.elev.hmin - 150) out.push(w.hmin(fmt(F.elev.hmin), fmt(S.elev.hmin)));
    if (F.elev.ela > S.elev.ela + 80) out.push(w.ela(fmt(F.elev.ela), fmt(S.elev.ela)));
    if (!out.length) out.push(w.none);
    return out;
  }

  function updatePanel() {
    const y = yearTarget, i = y - Y0;
    const proj = y > YO ? badge(`${tr('proj')} · ${SC[scen].rcp}`) : '';
    if (sel.length === 0) return;      // Übersicht: Zahlen stehen in der Grafik
    if (sel.length === 1) {
      const g = byId(sel[0]), f = g.f[i], os = obsStart(g), sp = document.getElementById('spark');
      if (!sp) return;
      d3.select('#sparkDot').attr('cx', sp._sx(y)).attr('cy', sp._sy(f));
      const lr = -lenAt(g, y), hasLen = Object.keys(g.lengthCum).length > 0;
      document.getElementById('facts').innerHTML = `
        <div><dt>${tr('area')}</dt><dd>${fmt(g.area0, 1)} → ${fmt(g.area[i], 1)} km²${proj ? ' ' + proj : ''}</dd></div>
        <div><dt>${tr('maxVol')}</dt><dd>${fmt(g.v0, 2)} km³ ${tr('water')}</dd></div>
        ${hasLen ? `<div><dt>${tr('tongue')(Y0)}</dt><dd>${fmt(Math.max(0, lr))} ${tr('shorter')}</dd></div>` : ''}
        <div><dt>${tr('measured')}</dt><dd>${tr('since')} ${os}${y < os ? ' ' + badge(tr('recon')) : ''}</dd></div>` +
        (projOn ? `<div><dt>${tr('iceIn')(Y1)}</dt><dd>${SC.rcp26.rcp}: ${pct(g.proj.rcp26.f.at(-1))} % · ${SC.rcp85.rcp}: ${pct(g.proj.rcp85.f.at(-1))} %</dd></div>` : '');
      return;
    }
    // ----- Vergleich -----
    const gs = sel.map(byId); if (!document.getElementById('cmpLead')) return;
    const lost = gs.map(g => 1 - g.f[i]);
    const ord = gs.map((g, k) => [g, lost[k]]).sort((a, b) => b[1] - a[1]);
    const [F, lF] = ord[0], [S, lS] = ord.at(-1);
    let lead;
    if (lS < 0.03) lead = tr('leadFew')(y);
    else {
      const r = (lF / lS - 1) * 100;
      lead = r < 5 ? tr('leadSame')(y) : tr('leadMore')(y, F.name, P_(lF), fmt(r), S.name, P_(lS));
      if (gs.length === 3 && r >= 5) lead += tr('leadMid')(ord[1][0].name, P_(ord[1][1]));
    }
    document.getElementById('cmpLead').innerHTML = lead + (proj ? ' ' + proj : '');
    const s1 = document.getElementById('spark1');
    d3.select(s1).selectAll('.dot').each(function (_, k) { d3.select(this).attr('cx', s1._sx(y)).attr('cy', s1._sy(gs[k].f[i])); });
    document.getElementById('cmpWhy').innerHTML = (lS < 0.03 ? [tr('tooLittle')] : whyList(F, S).slice(0, 2)).map(t => `<li>${t}</li>`).join('');
    document.getElementById('cmpRec').textContent = gs.filter(g => y < obsStart(g)).map(g => tr('reconBefore')(g.name, obsStart(g))).join(' ');
  }

  // ---------- Start ----------
  applyScenario(scen);
  layout();
  computeX(true);
  setProjection(false);
  setPanelOpen(false);
  soundBtn.textContent = tr('soundOn'); setPlaying(false);
  const q = new URLSearchParams(location.search);       // z. B. ?year=2050&glacier=B36-26,B43-03
  if (SC[q.get('scenario')]) applyScenario(q.get('scenario'));
  if (+q.get('year') > YO) setProjection(true, scen);
  if (q.get('year')) { setYear(+q.get('year')); yearF = yearTarget; level = meltedAll(yearF); }
  if (q.get('glacier')) { sel = q.get('glacier').split(',').filter(id => byId(id)).slice(0, MAX_SEL); afterSelect(); }
  if (q.get('over')) { const [a, b] = q.get('over').split(':'); if (byId(a) && byId(b)) { byId(a).over = b; computeX(true); } }
  requestAnimationFrame(frame);
})();
