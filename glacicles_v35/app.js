/* Schweizer Gletscher als Eiszapfen – d3.js (v9)
   Alle Gletscher in einer Reihe an einer gemeinsamen Achse; Farbe des Umrisses = Grössenklasse.
   Länge eines Zapfens = verbleibendes Eisvolumen seit 1915 (alle starten bei 100 %).
   Gruppen nach Eisvolumen 1915, jede mit eigener Farbe. Linien auf dem Eis = feste Eismenge je Gruppe.
   Bis zu drei Zapfen anklicken: Jeder bekommt ein eigenes Becken mit seinem Schmelzwasser.
   Ton: synthetische Wassertropfen (Web Audio). Schneller schmelzende Gletscher tropfen schneller und klingen höher. */
(() => {
  const D = window.GLACIER_DATA;
  const G = D.glaciers.slice(), Y0 = D.y0, YO = D.y1;          // YO = letztes Messjahr
  const Y1 = 2100;                                             // Zeitstrahl endet mit der Projektion (keine Fortschreibung)
  // Szenarien nach Huss & Hock (2015), Tabelle 2, Mitteleuropa: Volumenverlust 2010–2100 (Mittel aus 14 Klimamodellen)
  const SCEN = {
    rcp26: { get name() { return t('rcp26'); }, code: 'RCP2.6', get temp() { return `≈ +${fmt(1, 0)} °C`; }, loss: 0.77 },
    rcp45: { get name() { return t('rcp45'); }, code: 'RCP4.5', get temp() { return `≈ +${fmt(1.8, 1)} °C`; }, loss: 0.89 },
    rcp85: { get name() { return t('rcp85'); }, code: 'RCP8.5', get temp() { return `≈ +${fmt(3.7, 1)} °C`; }, loss: 0.98 }
  };
  let scen = 'rcp45';
  G.forEach(g => { g.fObs = g.f.slice(); g.lenObs = g.len.slice(); g.areaObs = g.area.slice(); g.baObs = g.ba.slice(); });
  // Projektion: Volumen 2100 = Volumen 2010 × (1 − Verlust). Ab dem letzten Messjahr exponentielle Abnahme bis dahin,
  // nach 2100 mit demselben Tempo fortgeschrieben. Länge ~ Volumen^0.44, Fläche ~ Volumen^(1/1.36).
  function project(key) {
    const loss = SCEN[key].loss, i10 = 2010 - Y0, iO = YO - Y0;
    G.forEach(g => {
      const fO = g.fObs[iO], f2100 = g.fObs[i10] * (1 - loss);
      const k = fO > f2100 ? Math.log(fO / f2100) / (2100 - YO) : 0.004;
      g.f = g.fObs.slice(); g.len = g.lenObs.slice(); g.area = g.areaObs.slice(); g.ba = g.baObs.slice();
      for (let y = YO + 1; y <= Y1; y++) {
        const f = fO * Math.exp(-k * (y - YO)), r = f / fO;
        g.f.push(f);
        g.len.push(g.lenObs[iO] * Math.pow(r, 0.44));
        g.area.push(g.areaObs[iO] * Math.pow(r, 1 / 1.36));
        const dV = g.v0 * (g.f[g.f.length - 2] - f);              // km³ Eis in diesem Jahr
        g.ba.push(-dV * 0.9 / Math.max(0.01, g.area[g.area.length - 1]) * 1000);
      }
    });
    const tot0 = G.reduce((a, g) => a + g.v0 * g.f[0], 0);
    D.melted = d3.range(Y1 - Y0 + 1).map(i => 1 - G.reduce((a, g) => a + g.v0 * g.f[i], 0) / tot0);
  }
  project(scen);
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = getComputedStyle(document.documentElement);
  const CATS = ['gross', 'mittel', 'klein'];
  const CAT = {
    gross:  { get name() { return t('cat_gross'); },  get range() { return t('rng_gross'); },    line: 0.2,  col: css.getPropertyValue('--gross').trim() || '#6f7dff' },
    mittel: { get name() { return t('cat_mittel'); }, get range() { return t('rng_mittel'); }, line: 0.02, col: css.getPropertyValue('--mittel').trim() || '#b37bff' },
    klein:  { get name() { return t('cat_klein'); },  get range() { return t('rng_klein'); }, line: 0.01, col: css.getPropertyValue('--klein').trim() || '#ff8ac6' }
  };
  // Markierungsfarben im Alpenglühen (Gold, Apricot, Rosé): warm, klar getrennt von den kühlen Eis- und Klassenfarben
  const SEL_COL = ['#ffffff', '#29b6ff', '#8f6bff'];
  // Auswahlfarbe: Farbe der Grössenklasse; sind zwei/drei derselben Klasse gewählt, bekommen sie deutlich andere Töne derselben Farbe
  const VAR_COL = { gross: ['#a48bff', '#e2d6ff', '#d86cff'], mittel: ['#2f9bff', '#a3d4ff', '#2f5bff'], klein: ['#3fe3ee', '#bdfbff', '#1fb89f'] };   // Grundton, hell, kräftig verschoben
  function selCol(g) {
    if (!sel.includes(g)) return g.col;
    const j = sel.filter(h => h.cat === g.cat).indexOf(g);
    return j <= 0 ? g.col : (VAR_COL[g.cat] || [g.col, g.col, g.col])[j];
  }
  const CUBE_COL = null;   // Schmelzwasser-Würfel: Eisweiss, Gletschertürkis, Lavendel – klar unterscheidbar auf dem blauen Wasser   // Auswahl in Blautönen: Eisweiss, Himmelblau, Indigo – Umriss, Name und Schmelzwasser gleichfarbig
  const SEL_DASH = ['none', '7 5', '1.5 4'];   // Auswahl 1 durchgezogen, 2 gestrichelt, 3 gepunktet – Farbe bleibt die Klassenfarbe

  // ---------- Hilfsfunktionen ----------
  const val = (arr, y) => {
    const c = Math.min(Math.max(y, Y0), Y1) - Y0, i = Math.floor(c), j = Math.min(i + 1, arr.length - 1);
    return arr[i] + (arr[j] - arr[i]) * (c - i);
  };
  const vol0 = g => g.v0 * g.f[0];
  const share = (g, y) => Math.max(0, val(g.f, y) / g.f[0]);           // verbleibender Anteil (0–1)
  const lenAt = (g, y) => Math.max(0, val(g.len, y));
  const rateAt = (g, y) => Math.max(0, (share(g, y - 5) - share(g, y)) / 5 * 100);   // % pro Jahr, letzte 5 Jahre
  // ---------- Sprache ----------
  const IN = window.I18N;
  let LANG = 'de'; try { const q = new URLSearchParams(location.search).get('lang') || localStorage.getItem('glacicles-lang'); if (IN.langs.includes(q)) LANG = q; } catch (e) {}
  const LI = () => IN.langs.indexOf(LANG);
  const t = (k, p = {}) => { const a = IN.D[k]; let x = a ? (a[LI()] || a[0]) : k; for (const [n, v] of Object.entries(p)) x = x.split('{' + n + '}').join(v); return x; };
  // Zahlen: Dezimalkomma (DE, FR, IT, RM), Dezimalpunkt (EN)
  const fmt = (n, d = 0) => { let x = n.toLocaleString('de-CH', { minimumFractionDigits: d, maximumFractionDigits: d }); if (LANG !== 'en') x = x.replace('.', ','); return x.replace('-', '−'); };
  const fmtV = v => fmt(v, v < 0.1 ? 3 : v < 1 ? 2 : 1);
  const pct = x => Math.round(x * 100);
  const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
  const f1 = n => n.toFixed(1);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VTOT = d3.sum(G, vol0);

  G.forEach((g, i) => {
    const v = vol0(g);
    g.cat = v > 1 ? 'gross' : v >= 0.3 ? 'mittel' : 'klein';
    g.i = i; g.col = CAT[g.cat].col; g.ph = hash(i + 3) * 9;
    g.drop = { t: hash(i + 7) * 3, state: 'hang' };
  });

  // ---------- SVG ----------
  const wrap = document.getElementById('wrap'), svg = d3.select('#chart'), tipEl = document.getElementById('tip');
  const defs = svg.append('defs');
  const lg = (id, x1, y1, x2, y2, stops) => {
    const g = defs.append('linearGradient').attr('id', id).attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2);
    stops.forEach(([o, c, a]) => g.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));
  };
  // Eis wie in v7: helle Ränder, durchscheinende blaue Mitte, Frost am Ansatz, Filter für Struktur
  lg('ice', 0, 0, 1, 0, [[0, '#f2fcff', .95], [.08, '#c9eaf5', .8], [.24, '#6f9cb8', .45], [.5, '#3d6787', .3],
    [.72, '#7fb0c9', .45], [.9, '#d4f1fb', .8], [1, '#ffffff', .95]]);
  lg('iceRoot', 0, 0, 0, 1, [[0, '#ffffff', .55], [.12, '#e6f7ff', .18], [.3, '#e6f7ff', 0]]);
  lg('iceShine', 0, 0, 0, 1, [[0, '#ffffff', .6], [.5, '#ffffff', .38], [1, '#ffffff', 0]]);
  lg('water', 0, 0, 0, 1, [[0, '#3f7fa8', .92], [0.45, '#2c6489', .94], [1, '#1b4568', .96]]);   // tiefes, ruhiges Blau – sticht nicht heraus
  lg('causticFade', 0, 0, 0, 1, [[0, '#fff', .55], [0.35, '#fff', .22], [1, '#fff', 0]]);
  { const m = defs.append('mask').attr('id', 'causticMask').attr('maskContentUnits', 'objectBoundingBox');
    m.append('rect').attr('width', 1).attr('height', 1).attr('fill', 'url(#causticFade)'); }
  { // Lichtnetz (Kaustik) wie Sonnenlicht unter der Wasseroberfläche
    const f = defs.append('filter').attr('id', 'causticF').attr('x', 0).attr('y', 0).attr('width', 1).attr('height', 1);
    f.append('feTurbulence').attr('type', 'turbulence').attr('baseFrequency', '0.022 0.07').attr('numOctaves', 1).attr('seed', 11).attr('result', 'n');
    f.append('feColorMatrix').attr('in', 'n').attr('type', 'matrix').attr('values', '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -7 0 0 0 1.25').attr('result', 'c');   // helle Adern dort, wo das Rauschen klein ist
    f.append('feGaussianBlur').attr('in', 'c').attr('stdDeviation', 1.3).attr('result', 'b');
    f.append('feComposite').attr('in', 'b').attr('in2', 'SourceGraphic').attr('operator', 'in'); }
  lg('waterIce', 0, 0, 1, 0, [[0, '#dff6ff', .7], [.04, '#a9d8ef', .45], [.5, '#4f86ad', .35], [.96, '#a9d8ef', .45], [1, '#dff6ff', .7]]);
  lg('waterSide', 0, 0, 0, 1, [[0, '#8ccbf0', .3], [1, '#5ba7d8', .1]]);
  lg('waterTop', 0, 0, 0, 1, [[0, '#d6f2ff', .24], [1, '#9fddfc', .14]]);
  // Tropfen wie ein Glaskörper: oben tiefblau, unten hell durchleuchtet, dunkler Rand, Glanzlicht
  // klarer Wassertropfen: fast durchsichtig, heller Rand, dunkle Lichtbrechung innen, Glanzpunkt
  const rgd = defs.append('radialGradient').attr('id', 'dropBody').attr('cx', .5).attr('cy', .55).attr('r', .55);
  [[0, '#cfefff', .05], [.7, '#bfe6ff', .12], [.92, '#ffffff', .55], [1, '#ffffff', .9]].forEach(([o, c, a]) => rgd.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));
  const rgi = defs.append('radialGradient').attr('id', 'dropGlow').attr('cx', .5).attr('cy', .4).attr('r', .6);
  [[0, '#06162a', .55], [.7, '#0b2a4a', .25], [1, '#0b2a4a', 0]].forEach(([o, c, a]) => rgi.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));
  defs.append('filter').attr('id', 'iceSoft').attr('x', '-50%').attr('y', '-10%').attr('width', '200%').attr('height', '120%')
    .append('feGaussianBlur').attr('stdDeviation', 2);
  const iceFilter = (id, seed) => {
    const f = defs.append('filter').attr('id', id).attr('x', '-35%').attr('y', '-4%').attr('width', '170%').attr('height', '112%')
      .attr('color-interpolation-filters', 'sRGB');
    f.append('feTurbulence').attr('type', 'fractalNoise').attr('baseFrequency', '0.045 0.009').attr('numOctaves', 3).attr('seed', seed).attr('result', 'n');
    f.append('feDisplacementMap').attr('in', 'SourceGraphic').attr('in2', 'n').attr('scale', 2.5)
      .attr('xChannelSelector', 'R').attr('yChannelSelector', 'G').attr('result', 'd');
    f.append('feTurbulence').attr('type', 'fractalNoise').attr('baseFrequency', '0.07 0.022').attr('numOctaves', 3).attr('seed', seed + 11).attr('result', 'm');
    f.append('feColorMatrix').attr('in', 'm').attr('type', 'matrix').attr('values', '0 0 0 0 0.06  0 0 0 0 0.16  0 0 0 0 0.26  -4.2 0 0 0 2.35').attr('result', 'm2');
    f.append('feComposite').attr('in', 'm2').attr('in2', 'd').attr('operator', 'in').attr('result', 'm3');
    f.append('feTurbulence').attr('type', 'fractalNoise').attr('baseFrequency', '0.11 0.03').attr('numOctaves', 2).attr('seed', seed + 7).attr('result', 'b');
    f.append('feSpecularLighting').attr('in', 'b').attr('surfaceScale', 3).attr('specularConstant', 1.1).attr('specularExponent', 22)
      .attr('lighting-color', '#fff').attr('result', 's').append('feDistantLight').attr('azimuth', 225).attr('elevation', 48);
    f.append('feComposite').attr('in', 's').attr('in2', 'd').attr('operator', 'in').attr('result', 's2');
    f.append('feColorMatrix').attr('in', 's2').attr('type', 'matrix').attr('values', '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.55 0').attr('result', 's3');
    f.append('feTurbulence').attr('type', 'fractalNoise').attr('baseFrequency', '0.9 0.35').attr('numOctaves', 1).attr('seed', seed + 3).attr('result', 'k');
    f.append('feColorMatrix').attr('in', 'k').attr('type', 'matrix').attr('values', '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  5 0 0 0 -3.6').attr('result', 'k2');
    f.append('feComposite').attr('in', 'k2').attr('in2', 'd').attr('operator', 'in').attr('result', 'k3');
    const m = f.append('feMerge');
    ['d', 'm3', 's3', 'k3'].forEach(x => m.append('feMergeNode').attr('in', x));
  };
  G.forEach(g => iceFilter('iceF' + g.i, 2 + g.i * 5));
  iceFilter('waterF', 97);                                    // dieselbe Struktur für das Wasser

  const gridG = svg.append('g').attr('class', 'grid');
  const axisG = svg.append('g').attr('class', 'axis');
  const headG = svg.append('g');
  const basinG = svg.append('g');
  const rippleG = svg.append('g');
  const iceG = svg.append('g');
  const labelG = svg.append('g');
  const dropG = svg.append('g');

  // ---------- Zustand ----------
  let W = 0, H = 0, wIce = 40, groups = [], hp = 1, basins = [];
  const P = { l: 106, r: 0, t: 142, b: 0 };   // links: 20 px bis zur Achsenbeschriftung                   // oben Platz für die schrägen Namen
  let basinTop = 0;
  let yearTarget = Y0, yearF = Y0, level = 0, playing = false, lastStep = 0, drawnYear = NaN;
  let sortKey = 'vol', lineUnit = 0.2;                      // 1 Linie = lineUnit km³ Eis, für alle Gletscher gleich
  const shown = { gross: true, mittel: true, klein: true };
  let sel = [];                                              // ausgewählte Gletscher (max. 3)
  const order = {};

  // ---------- Zapfen ----------
  const ic = iceG.selectAll('g.icicle').data(G, d => d.id).join(enter => {
    const e = enter.append('g').attr('class', 'icicle').attr('tabindex', 0).attr('role', 'button');
    e.append('path').attr('class', 'ghost');
    const t = e.append('g').attr('class', 'ice-tex');           // läuft durch den Eis-Filter
    t.append('path').attr('class', 'ice-body').attr('fill', 'url(#ice)');
    t.append('path').attr('class', 'ice-root').attr('fill', 'url(#iceRoot)');
    t.append('path').attr('class', 'ice-shine').attr('fill', 'url(#iceShine)').attr('filter', 'url(#iceSoft)');
    t.append('path').attr('class', 'ice-rim');
    e.append('path').attr('class', 'ice-lines');
    e.append('path').attr('class', 'sel-outline');
    const b = e.append('g').attr('class', 'badge').attr('display', 'none');
    b.append('circle').attr('class', 'badge-c').attr('r', 9);
    b.append('text').attr('class', 'badge-t').attr('dy', 4);
    e.append('rect').attr('class', 'hit');
    return e;
  })
    .attr('aria-label', d => `${d.name}. Anklicken zum Vergleichen, mit Pfeiltasten verschieben.`)
    .on('pointerenter pointermove', (e, d) => { if (!d.dragging) showTip(e, d); })
    .on('pointerleave', () => tipEl.hidden = true)
    .on('focus', (e, d) => showTip(null, d))
    .on('blur', () => tipEl.hidden = true)
    .on('keydown', (e, d) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSel(d); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); moveInOrder(d, e.key === 'ArrowLeft' ? -1 : 1); }
    });
  ic.each(function (g) { g.el = d3.select(this); });
  ic.select('.ghost').attr('stroke', g => g.col);
  ic.select('.ice-tex').attr('filter', g => `url(#iceF${g.i})`);
  // Namen schräg, lange Namen auf zwei Zeilen (Vorsatz wie «Glacier de» oben, Hauptname unten)
  const nameLines = n => { const w = n.split(' '); return w.length > 1 && n.length > 13 ? [w.slice(0, -1).join(' '), w[w.length - 1]] : [n]; };
  const labels = labelG.selectAll('text').data(G).join('text').attr('class', 'glabel');
  labels.each(function (g) { g.label = d3.select(this); });
  const shortName = g => { const n = g.name.split(' ').pop().replace(/gletscher$/i, ''); return n.charAt(0).toUpperCase() + n.slice(1); };
  function setLabelText(t, L) { t.selectAll('tspan').remove(); L.forEach((ln, k) => t.append('tspan').attr('x', 0).attr('dy', k === 0 ? (L.length > 1 ? -(L.length - 1) * 1.05 + 'em' : 0) : '1.05em').text(ln)); }
  // mögliche Umbrüche eines Namens, von einer Zeile bis zu Silbentrennung bei «-gletscher» / «-firn»
  function nameOptions(n) {
    const w = n.split(' '), out = [[n]];
    const small = /^(de|da|del|du|des|la|le)$/i;
    if (w.length > 1) out.push([w.slice(0, -1).join(' '), w[w.length - 1]]);
    const lines = []; w.forEach(x => { if (lines.length && small.test(lines[lines.length - 1])) lines[lines.length - 1] += ' ' + x; else lines.push(x); });
    if (lines.length > 2) out.push(lines);
    const hy = s => { const m = s.match(/^(.{3,})(gletscher|firn)$/i); return m ? [m[1] + '-', m[2]] : [s]; };
    const pre = w.length > 1 ? [w.slice(0, -1).join(' ')] : [];
    const h = [...pre, ...hy(w[w.length - 1])]; if (h.length > out[out.length - 1].length) out.push(h);
    const h2 = [...lines.slice(0, -1), ...hy(lines[lines.length - 1])]; if (h2.length > h.length) out.push(h2);
    const seen = new Set(); return out.filter(o => { const k = o.join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  }
  let labelShort = false;
  labels.each(function (d) { setLabelText(d3.select(this), nameLines(d.name)); });

  // Werte für den Tooltip: gemessen, wo es Messungen gibt; sonst geschätzt (mit «ca.»)
  function tipVals(g, y) {
    const iy = Math.round(y), i = iy - Y0, iO = YO - Y0, s = share(g, iy);
    let A, L, aKnown = false, lKnown = false;
    if (iy > YO) {                                   // Zukunft: Fläche und Länge aus dem Volumen geschätzt (Volumen-Flächen-Skalierung)
      const r = Math.max(0, s / Math.max(1e-6, g.f[iO]));
      A = g.area[iO] * Math.pow(r, 0.74); L = g.len[iO] * Math.pow(r, 0.4);
    } else {
      const a = g.area; A = a[i];
      aKnown = i > 0 && i < a.length - 1 && Math.abs(a[i - 1] - 2 * a[i] + a[i + 1]) > 1e-4;   // Inventarjahr (Knick in der Reihe)
      L = g.len[i]; lKnown = (g.lenMeasured || []).includes(iy);
    }
    return { s, v: vol0(g) * s, A, L, aKnown, lKnown, sKnown: iy <= YO };
  }
  function showTip(e, g) {
    const o = tipVals(g, yearF), ca = k => k ? '' : t('ca') + ' ';
    tipEl.hidden = false;
    tipEl.innerHTML = `<b class="tn">${esc(g.name)}</b>` +
      `<span class="tl">${ca(o.sKnown)}${t('left', { p: pct(o.s) + ' %', y: Y0 })}</span>` +
      `<span class="tg"><i>${t('vol')}</i><em>${ca(false)}${fmtV(o.v)} km³</em>` +
      `<i>${t('area')}</i><em>${ca(o.aKnown)}${fmt(o.A, 1)} km²</em>` +
      `<i>${t('len')}</i><em>${ca(o.lKnown)}${fmt(Math.max(0, o.L), 1)} km</em></span>`;
    const r = wrap.getBoundingClientRect();
    const x = e ? e.clientX - r.left : g.xC, y = e ? e.clientY - r.top : P.t + 80;
    tipEl.style.left = Math.max(150, Math.min(r.width - 150, x)) + 'px'; tipEl.style.top = y + 'px';
    tipEl.classList.toggle('below', y < 170);                 // oben: Tooltip unter den Zeiger
  }

  // Form: organischer Zapfen mit runder Spitze. Linien = feste Eismenge, gezählt ab dem Ansatz.
  function shape(g, w, L, lineEvery) {
    const N = 46, ph = g.ph, poly = p => p.map(q => f1(q[0]) + ',' + f1(q[1])).join('L');
    const tipR = Math.max(1.6, Math.min(w * 0.09, 5));
    const raw = u => (w / 2) * Math.pow(1 - u, 0.95) * (1 + Math.min(1, u * 4) * (0.09 * Math.sin(u * 13 + ph) + 0.05 * Math.sin(u * 29 + ph * 2)));
    const half = u => Math.max(tipR, raw(u));
    const uE = Math.max(0, 1 - tipR / Math.max(L, 1e-6));
    const sideL = d3.range(N + 1).map(i => { const u = uE * i / N; return [-half(u), L * u]; });
    const sideR = d3.range(N + 1).map(i => { const u = uE * (N - i) / N; return [half(u), L * u]; });
    const yE = L * uE, xl = -half(uE), xr = half(uE);
    const body = 'M' + poly(sideL) + `C${f1(xl)},${f1(yE + tipR * 1.4)} ${f1(xr)},${f1(yE + tipR * 1.4)} ${f1(xr)},${f1(yE)}` + 'L' + poly(sideR) + 'Z';
    const band = (a, b, u0, u1) => {
      const us = d3.range(25).map(j => u0 + (u1 - u0) * j / 24);
      return 'M' + poly(us.map(u => [half(u) * a, L * u])) + 'L' + poly(us.map(u => [half(u) * b, L * u]).reverse()) + 'Z';
    };
    let lines = '';
    if (lineEvery > 0) for (let y = lineEvery; y < yE - 1; y += lineEvery) {
      const h = half(y / L) * 0.97, c = Math.min(5, h * 0.25);
      lines += `M${f1(-h)},${f1(y)}Q0,${f1(y + c)} ${f1(h)},${f1(y)}`;
    }
    const rim = w > 5 ? 'M' + poly(d3.range(20).map(j => { const u = 0.02 + 0.8 * j / 19; return [-half(u) * 0.86, L * u]; })) : '';
    return { body, lines, rim, tipR, shine: w > 4 ? band(-0.62, -0.3, 0.01, 0.82) : '' };
  }

  // ---------- Ordnen, Gruppen, Platz ----------
  function metric(g, key, y) {
    switch (key) {
      case 'area': return val(g.area, y);
      case 'melt': return rateAt(g, y);
      case 'len': return lenAt(g, y);
      default: return vol0(g) * share(g, y);
    }
  }
  function sortOrders() {
    G.forEach(g => { if (g.onto && (!shown[g.onto.cat] || !shown[g.cat])) g.onto = null; });
    order.alle = G.filter(g => shown[g.cat] && !g.onto).sort((a, b) => metric(b, sortKey, yearTarget) - metric(a, sortKey, yearTarget));
    resetBtn.hidden = true;
  }
  function layout() {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    W = r.width; H = r.height;
    { const lens = labels.nodes().map(n => { const ts = [...n.querySelectorAll('tspan')], k = ts.length; return Math.max(...ts.map((t, i) => t.getComputedTextLength() * 1.06 + (k - 1 - i) * 28)); }), maxL = Math.max(100, ...lens);
      const ic = document.querySelector('.filterbar') || document.querySelector('.topline .icons'), off = ic ? ic.getBoundingClientRect().bottom - svg.node().getBoundingClientRect().top : 0;
      P.t = Math.round(Math.max(0, off) + 20 + maxL * 0.5 + 6); }   // 30°: Höhe = halbe Textlänge   // 20 px Luft zwischen längstem Namen und Icons
    P.r = W - 50; P.b = H - 40;   // unten Platz für die Gesamt-Anschrift
    const bh = Math.max(86, (P.b - P.t) * 0.24);    // Becken flacher, damit die 100-%-Skala der Zapfen länger wird
    basinTop = P.b - bh; hp = basinTop - P.t;          // 100 % der Zapfen = Oberkante des Beckens (eine gemeinsame Linie)
    { const tl = document.querySelector('.topline'), vz = document.getElementById('viz');
      if (tl && vz) tl.style.paddingLeft = Math.max(8, svg.node().getBoundingClientRect().left - vz.getBoundingClientRect().left + P.l - 4) + 'px'; }
    const n = Math.max(1, order.alle.length), avail = P.r - P.l - 44;   // gestapelte geben ihren Platz frei, die übrigen rücken auseinander
    const slot = Math.min(150, avail / n);
    wIce = Math.max(10, Math.min(64, slot * 0.66, slot - 22));
    groups = [{ c: 'alle', x0: P.l + 44, x1: P.l + 44 + slot * n, slot }];   // eine Reihe, eine Achse
    G.forEach(g => g.el.attr('display', shown[g.cat] ? null : 'none'));
    placeSlots(true);
    drawStatic();
    drawnYear = NaN;
    return true;
  }
  function placeSlots(instant) {
    groups.forEach(gr => order[gr.c].forEach((g, i) => {
      g.gr = gr; g.xT = gr.x0 + gr.slot * (i + 0.42);
      if (instant || g.xC == null) g.xC = g.xT;
    }));
    // übereinandergelegte Zapfen sitzen auf ihrem Basis-Zapfen
    G.filter(g => g.onto).forEach(g => { g.gr = g.onto.gr; g.xT = g.onto.xT; if (instant || g.xC == null) g.xC = g.xT; });
  }
  function moveInOrder(g, dir) {
    if (g.onto) { order.alle.splice(order.alle.indexOf(g.onto) + 1, 0, g); g.onto = null; updateStack(); relayout(); }
    const o = order.alle, i = o.indexOf(g), j = Math.max(0, Math.min(o.length - 1, i + dir));
    if (i === j) return;
    o.splice(i, 1); o.splice(j, 0, g); placeSlots(false); resetBtn.hidden = false;
  }
  const yP = p => P.t + p / 100 * hp;                       // Prozent -> y

  // Achse, Raster, Gruppenköpfe, Umrisse 1915
  function drawStatic() {
    const ticks = [0, 25, 50, 75, 100];
    // sehr zarte Hilfslinien nur bei 25 / 50 / 75 / 100 %
    gridG.selectAll('line').data([25, 50, 75, 100]).join('line').attr('x1', P.l - 4).attr('x2', P.r).attr('y1', yP).attr('y2', yP)
      .attr('stroke', '#fff').attr('stroke-opacity', 0.09).attr('stroke-width', 1);
    axisG.html('');
    axisG.append('line').attr('x1', P.l - 4).attr('x2', P.l - 4).attr('y1', P.t).attr('y2', P.b);   // eine durchgehende Achse bis zum Beckenboden
    // Skala des Beckens: 0 % unten, 100 % = alles geschmolzen an der Oberkante
    [0, 50, 100].forEach(v => { const y = P.b - v / 100 * (P.b - basinTop);   // 100 % des Beckens = 100 % der Zapfen
      axisG.append('line').attr('x1', P.l - 10).attr('x2', P.l - 4).attr('y1', y).attr('y2', y);
      if (v > 0) axisG.append('text').attr('x', P.l - 14).attr('y', y + 4).attr('text-anchor', 'end').text(v + ' %'); });
    ticks.forEach(v => {
      if (v < 100) axisG.append('line').attr('x1', P.l - 10).attr('x2', P.l - 4).attr('y1', yP(v)).attr('y2', yP(v));
      if (v > 0 && v < 100) axisG.append('text').attr('x', P.l - 14).attr('y', yP(v) + 4).attr('text-anchor', 'end').text(v + ' %');   // 100 % nur einmal (beim Becken)
    });
    // Achsentitel waagrecht über der Achse (gut lesbar)
    // Achsentitel im 45°-Winkel wie die Gletschernamen
    { const tr = t, tt = axisG.append('text').attr('class', 'title').attr('transform', `translate(${P.l - 44},${P.t - 12}) rotate(-30)`);
      // Zeilenumbruch: höchstens ca. 15 Zeichen pro Zeile (z. B. «Volume de glace / en % / depuis 1915»)
      const wrap = s => s.split(' ').reduce((L, w) => { if (L.length && (L[L.length - 1] + ' ' + w).length <= 15) L[L.length - 1] += ' ' + w; else L.push(w); return L; }, []);
      const lines = [...wrap(tr('ax1')), tr('ax2', { y: Y0 })];
      if (lines.length > 2 && (lines[lines.length - 2] + ' ' + lines[lines.length - 1]).length <= 17) lines.splice(-2, 2, lines[lines.length - 2] + ' ' + lines[lines.length - 1]);
      const n = lines.length;
      lines.forEach((s, k) => tt.append('tspan').attr('x', k === n - 1 ? 14 : 0).attr('dy', k === 0 ? -(n - 2) * 15 : 15).text(s)); }
    headG.html('');
    headG.append('line').attr('x1', P.l - 4).attr('x2', P.r).attr('y1', P.t).attr('y2', P.t).attr('stroke', '#fff').attr('stroke-width', 1.5);
    G.forEach(g => {
      const L = hp, every = lineUnit / vol0(g) * hp;
      g.lineDense = false;                                     // Linien immer zeichnen, auch wenn sie dicht liegen
      g.lineEvery = Math.max(1.2, every);
      g.ghostShape = shape(g, wIce, L, g.lineEvery);
    });
    ic.select('.ghost').attr('d', g => g.ghostShape.body);
    ic.select('.hit').attr('x', -wIce / 2 - 6).attr('width', wIce + 12).attr('y', 0).attr('height', hp + 8);
  }
  function placeLabels() {
    const col = g => selCol(g);   // Name in der Farbe von Zapfen-Umriss und Würfel
    const bases = G.filter(b => !b.onto && G.some(h => h.onto === b));
    const inStack = g => !!g.onto || bases.includes(g);
    labels.attr('display', g => shown[g.cat] && !inStack(g) ? null : 'none').classed('gonelbl', g => !!g.gone)
      .attr('transform', g => `translate(${f1(g.xC - 4)},${P.t - 8}) rotate(-30)`)
      .classed('on', g => sel.includes(g)).style('fill', col);
    // übereinandergelegte Zapfen: Namen nebeneinander auf einer Zeile («Aletsch / Findel / Allalin»)
    const short = shortName;   // «Aletsch», «Findel», «Morteratsch»
    labelG.selectAll('text.stacklabel').data(bases, b => b.id).join('text').attr('class', 'stacklabel glabel on')
      .attr('transform', b => `translate(${f1(b.xC - 4)},${P.t - 8}) rotate(-30)`)
      .each(function (b) {
        const grp = [b, ...G.filter(h => h.onto === b)], t = d3.select(this);
        t.selectAll('tspan').data(grp.flatMap((g, i) => i ? [{ sep: 1 }, g] : [g])).join('tspan')
          .text(d => d.sep ? ' / ' : short(d)).style('fill', d => d.sep ? 'rgba(255,255,255,.6)' : col(d));
      });
    // Platz prüfen: je Name den kleinsten Zeilenumbruch wählen, der die Nachbarn nicht berührt
    {
      const vis = G.filter(g => shown[g.cat] && (!inStack(g) || bases.includes(g))).sort((a, b) => a.xC - b.xC);
      const node = labels.node(), fs = (node && parseFloat(getComputedStyle(node).fontSize)) || 12, lh = fs * 1.05;
      const opts = vis.map(g => {
        if (bases.includes(g)) { const n = labelG.selectAll('text.stacklabel').filter(b => b === g).node(); return [[{ w: n ? n.getComputedTextLength() : 0, v: 0, L: null }]]; }
        const t = g.label;
        return nameOptions(g.name).map(L => { setLabelText(t, L); return [...t.node().querySelectorAll('tspan')].map((s, k) => ({ w: s.getComputedTextLength(), v: (k - (L.length - 1)) * lh, L })); });
      });
      // Kollision zweier Namen (lokales, um −30° gedrehtes Koordinatensystem des linken Namens)
      const hit = (bA, bB, dx) => { const du = dx * 0.866, dv = dx * 0.5, pad = bA === axB ? 12 : 2;
        return bA.some(a => bB.some(b => a.w + pad > du && b.w + du > 0 && (b.v + dv - fs * 0.78 - pad) < (a.v + fs * 0.28) && (a.v - fs * 0.78) < (b.v + dv + fs * 0.28 + pad))); };
      const pick = [];
      // Achsentitel links zählt wie ein Nachbar
      const axT = axisG.select('text.title').node(), axS = axT ? [...axT.querySelectorAll('tspan')] : [];
      const axB = axT ? axS.map((s, k) => ({ w: s.getComputedTextLength() + (+s.getAttribute('x') || 0), v: (k - (axS.length - 2)) * 15 - 3 })) : null;
      vis.forEach((g, i) => {
        const prev = i ? pick[i - 1] : axB, dxP = i ? g.xC - vis[i - 1].xC : (g.xC - 4) - (P.l - 44);
        const next = vis[i + 1], dxN = next ? next.xC - g.xC : 0, nextBest = next ? opts[i + 1][opts[i + 1].length - 1] : null;
        const maxW = Math.min(next ? dxN * 0.866 * 1.75 : 1e9, (W - 6 - (g.xC - 4)) / 0.866);   // nicht zu weit über die Nachbarn und nicht über den Rand
        const fits = o => Math.max(...o.map(l => l.w)) <= maxW;
        let ch = opts[i].find(o => fits(o) && (!prev || !hit(prev, o, dxP)) && (!next || !hit(o, nextBest, dxN)));
        if (!ch) ch = opts[i].find(o => (!prev || !hit(prev, o, dxP)) && (!next || !hit(o, nextBest, dxN)))
          || opts[i].find(o => fits(o) && (!prev || !hit(prev, o, dxP))) || opts[i].find(o => !prev || !hit(prev, o, dxP)) || opts[i][opts[i].length - 1];
        pick.push(ch); if (ch[0].L) setLabelText(g.label, ch[0].L);
      });
    }
  }

  // ---------- Vergleich ----------
  const selList = document.getElementById('selList'), clearBtn = document.getElementById('clearSel');
  function toggleSel(g) {
    const i = sel.indexOf(g);
    if (i >= 0) sel.splice(i, 1);
    else { if (sel.length >= 3) sel.shift(); sel.push(g); }   // höchstens drei
    updateSel();
  }
  var prevSelLen = 0;
  function updateSel() {
    ic.each(function (g) {
      const k = sel.indexOf(g), el = d3.select(this);
      el.select('.sel-outline').attr('d', null);
      el.select('.ice-body').style('stroke', g.col).style('stroke-width', 1.6).style('stroke-opacity', 1);
      el.select('.ghost').attr('class', 'ghost' + (k >= 0 ? ' sel' + k : '')).style('stroke', selCol(g)).style('filter', null);
      el.select('.badge').attr('display', 'none');                // keine Nummern auf den Zapfen
      el.select('.badge-c').attr('fill', g.col);
      el.select('.badge-t').text(k + 1);
      el.classed('dim', sel.length > 0 && k < 0);
    });
    const chips = document.getElementById('selChips') || document.createElement('div');
    chips.innerHTML = sel.map((g, k) => `<span class="chipsel" style="--c:${g.col}"><i></i>${esc(g.name)} <b data-i="${k}"></b>` +
      `<button type="button" aria-label="${esc(g.name)} entfernen" data-rm="${k}">×</button></span>`).join('');
    chips.querySelectorAll('[data-rm]').forEach(bt => bt.onclick = () => { sel.splice(+bt.dataset.rm, 1); updateSel(); });
    const hint = document.getElementById('cmpHint'); if (hint) hint.hidden = sel.length > 0;
    clearBtn.hidden = !sel.length;
    placeLabels(); updateSide();
    if (!sel.length && prevSelLen) closeSide();               // alles abgewählt: einklappen (aufgeklappt wird nur beim Übereinanderlegen)
    styleStack();
    prevSelLen = sel.length;
  }
  clearBtn.onclick = () => { sel = []; updateSel(); };
  svg.on('click.desel', e => { if (e.target.closest('.icicle')) return; unstackAll(); if (sel.length) { sel = []; updateSel(); } });   // nur Klick in die Grafik neben die Zapfen löst Auswahl und Overlay   // Klick daneben = alles abwählen

  // ---------- Seitenleiste: Vergleich der gewählten Gletscher ----------
  const side = document.getElementById('side'), sideInner = document.getElementById('sideInner'), sideToggle = document.getElementById('sideToggle');
  side.classList.add('closed'); sideToggle.setAttribute('aria-expanded', 'false');   // anfangs zu
  sideToggle.onclick = () => { const open = !side.classList.toggle('closed'); sideToggle.setAttribute('aria-expanded', open); };
  const catBadge = g => `<span class="cbadge" style="--c:${g.col}">${esc(CAT[g.cat].name)}</span>`;
  function sideSpark(list) {
    const W = 260, H = 96, x = d3.scaleLinear([Y0, Y1], [0, W]), y = d3.scaleLinear([0, 1], [H, 4]);
    const yr = Math.round(yearTarget), yrs = d3.range(Y0, yr + 1);
    const lines = list.map((g, k) => `<path d="${d3.line(v => x(v), v => y(share(g, v)))(yrs)}" fill="none" stroke="${selCol(g)}" stroke-width="1.8"${list === sel && SEL_DASH[k] !== 'none' ? ` stroke-dasharray="${SEL_DASH[k]}"` : ''} stroke-linecap="round"/>` +
      `<circle cx="${x(yr)}" cy="${y(share(g, yr))}" r="3.2" fill="${selCol(g)}"/>`).join('');
    return `<svg class="spark" viewBox="-4 0 ${W + 8} ${H + 18}"><line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="rgba(255,255,255,.35)"/>` +
      `<line x1="${x(YO)}" x2="${x(YO)}" y1="4" y2="${H}" stroke="rgba(255,255,255,.18)" stroke-dasharray="2 3"/>${lines}` +
      `<text x="0" y="${H + 14}">${Y0}</text><text x="${W}" y="${H + 14}" text-anchor="end">${Y1}</text></svg>`;
  }
  function updateSide() {
    if (!sideInner) return;
    const yr = Math.round(yearTarget), lost = g => pct(1 - share(g, yr)) + ' %';
    const mb = g => d3.mean(d3.range(yr - 9, yr + 1), v => val(g.ba, v));
    if (!sel.length) {
      sideInner.innerHTML = `<p class="sideempty">${t('sidePick')}</p>`;
      return;
    }
    const lead = sel.map(g => t('sideLost', { n: `<b>${esc(g.name)}</b>`, p: lost(g) })).join(' ');
    sideInner.innerHTML = sel.map((g, k) => `<h3 class="selname"><i style="--c:${selCol(g)};--d:${k}"></i>${esc(g.name)} ${catBadge(g)}</h3>`).join('') +
      `<p class="sidetext">${t('sideUntil', { y: yr })} ${lead}</p>` +
      (sel.length > 1 ? `<button type="button" class="sidebtn" id="stackBtn">${t('sideStack')}</button>` : '') +
      `<p class="sidelabel">${t('sideCurve')}</p>${sideSpark(sel)}` +
      `<p class="sidelabel">${t('sideWhy')}</p><ul class="sidewhy">` +
      sel.map(g => `<li><b>${esc(g.name)}:</b> ${t('sideArea', { a: fmt(val(g.area, Math.min(yr, YO)), 1) })}, ${t('sideMb', { m: fmt(mb(g), 2) })}</li>`).join('') + '</ul>';
    const sb = document.getElementById('stackBtn');
    if (sb) sb.onclick = () => {   // gewählte Zapfen auf den ersten legen
      const base = sel[0].onto || sel[0]; rememberOrder();
      sel.slice(1).forEach(g => { if (g === base || g.onto === base) return; if (g.onto == null) order.alle.splice(order.alle.indexOf(g), 1); G.filter(h => h.onto === g).forEach(h => { h.onto = base; }); g.onto = base; });
      updateStack(); relayout(); resetBtn.hidden = false; openSide();
    };
  }

  // Becken: links das Gesamtbecken, rechts je eines pro ausgewähltem Gletscher
  function basinBoxes() {
    const x0 = P.l - 4, x1 = P.r, n = 0;                     // ein Becken, links direkt an der Y-Achse
    if (!n) return [{ x0, x1, all: true }];
    const gap = 18, wAll = (x1 - x0) * (n === 1 ? 0.5 : 0.34);
    const wOne = (x1 - x0 - wAll - gap * n) / n;
    const out = [{ x0, x1: x0 + wAll, all: true }];
    sel.forEach((g, k) => { const a = x0 + wAll + gap + k * (wOne + gap); out.push({ x0: a, x1: a + wOne, g, k }); });
    return out;
  }
  // Becken im Stil der Eiszapfen: keine Box, sondern ein Wasserkörper mit derselben Eisfärbung und Struktur.
  // Der gestrichelte Umriss zeigt "voll" (wie der Umriss 1915 bei den Zapfen).
  const capPath = (x0, x1, top, bot, R) =>
    `M${x0},${top}L${x0},${f1(bot - R)}Q${x0},${bot} ${f1(x0 + R)},${bot}L${f1(x1 - R)},${bot}Q${x1},${bot} ${x1},${f1(bot - R)}L${x1},${top}`;
  function drawBasins(now) {
    const bot = P.b, top = basinTop;
    basins = basinBoxes().map(b => {
      let frac, big, sub, name = null, col = '#ffffff';
      if (b.all) {
        frac = level;
        big = `${pct(level)} %`;
        sub = [`des Eises dieser ${G.length} Gletscher ist von ${Y0} bis ${yearTarget} geschmolzen` + (yearTarget > YO ? ` (${t('proj', { s: SCEN[scen].name, t: SCEN[scen].temp })})` : ''),
          `${fmt(level * VTOT, 1)} km³ Eis (≈ ${fmt(level * VTOT * 0.9, 1)} km³ Wasser)`];
      } else {
        // Anteil dieses Gletschers am gesamten Schmelzwasser aller 12 Gletscher
        const g = b.g, lost = vol0(g) * (1 - share(g, yearF)), all = Math.max(1e-9, level * VTOT);
        frac = Math.min(1, lost / all); col = g.col; name = `${b.k + 1}  ${g.name}`;
        big = `${fmt(frac * 100, frac < 0.1 ? 1 : 0)} %`;
        sub = ['des gesamten Schmelzwassers', `${fmtV(lost)} von ${fmt(all, 1)} km³`];
      }
      const R = 0;   // eckiges Becken
      const surf = bot - frac * (bot - top);
      const dXb = Math.round(Math.min(100, Math.max(40, (b.x1 - b.x0) * 0.085)));   // wie die 3D-Tiefe in drawBasins
      return { ...b, R, DX: dXb, DY: 18, XF: b.x1 - dXb, surf, frac, big, sub, name, col, bot, top, key: b.all ? 'all' : b.g.id };
    });
    const wy = x => REDUCED ? 0 : 1.8 * Math.sin(x * 0.03 + now * 0.0011) + 1.1 * Math.sin(x * 0.07 - now * 0.0015);
    const pp = arr => arr.map(p => f1(p[0]) + ',' + f1(p[1])).join('L');
    const bs = basinG.selectAll('g.basin').data(basins, b => b.key).join(enter => {
      const e = enter.append('g').attr('class', 'basin');
      e.append('clipPath').attr('id', b => 'clip-' + b.key).append('path');
      const w = e.append('g').attr('class', 'w-body').attr('clip-path', b => `url(#clip-${b.key})`);
      w.append('path').attr('class', 'w-depth').attr('fill', 'url(#water)');
      w.append('path').attr('class', 'w-caustic').attr('fill', '#fff').attr('filter', 'url(#causticF)').attr('mask', 'url(#causticMask)').attr('opacity', .3);
      w.append('path').attr('class', 'w-top').attr('fill', 'url(#water)');   // Wasseroberfläche in Aufsicht: gleiche Textur …
      w.append('path').attr('class', 'w-topshade').attr('fill', '#03101b').attr('fill-opacity', .42);   // … aber abgedunkelt, damit das Becken plastisch wirkt
      w.append('path').attr('class', 'w-side').attr('fill', 'url(#water)');
      w.append('path').attr('class', 'w-sideshade').attr('fill', '#04121e').attr('fill-opacity', .28);
      w.append('path').attr('class', 'w-back').attr('fill', 'none').attr('stroke', '#fff').attr('stroke-opacity', .55).attr('stroke-width', 1);
      e.append('path').attr('class', 'w-surf').attr('clip-path', b => `url(#clip-${b.key})`).attr('fill', 'none').attr('stroke', '#fff').attr('stroke-opacity', .85).attr('stroke-width', 1.4);
      e.append('g').attr('class', 'layers');                 // Anteile der ausgewählten Gletscher
      e.append('path').attr('class', 'basin-cap');
      e.append('text').attr('class', 'bname');
      e.append('text').attr('class', 'cap100');
      e.append('text').attr('class', 'big').attr('text-anchor', 'end');
      e.append('text').attr('class', 'bsub').attr('text-anchor', 'end');
      e.append('text').attr('class', 'bsub b2').attr('text-anchor', 'end');
      return e;
    });
    bs.each(function (b) {
      const el = d3.select(this), { x0, x1: X1, R, surf, bot, top } = b, wet = b.frac > 0.002;
      // 3D-Becken: Vorderseite x0…x1, Tiefe nach rechts hinten (dX, dY)
      const dX = Math.round(Math.min(100, Math.max(40, (X1 - x0) * 0.085))), dY = -18, x1 = X1 - dX;
      el.select('clipPath path').attr('d', `M${x0},${top - 40}L${X1},${top - 40}L${X1},${bot + dY}L${x1},${bot}L${x0},${bot}Z`);
      const fr = [];
      for (let x = x0; x < x1; x += 14) fr.push([x, surf + wy(x)]);
      fr.push([x1, surf + wy(x1)]);
      const body = `M${pp(fr)}L${x1},${bot}L${x0},${bot}Z`;
      el.select('.w-depth').attr('d', wet ? body : null);
      el.select('.w-caustic').attr('d', wet ? body : null);
      // hintere Wasserkante leicht versetzt: wirkt wie eine Oberfläche in Aufsicht
      const back = fr.map(([x, y]) => [x + dX, y + dY + wy(x * 1.7 + 40) * 0.6]);
      el.select('.w-top').attr('d', wet ? `M${pp(back)}L${pp(fr.slice().reverse())}Z` : null);
      el.select('.w-topshade').attr('d', wet ? `M${pp(back)}L${pp(fr.slice().reverse())}Z` : null);
      const sR = fr[fr.length - 1][1], bR = back[back.length - 1][1];
      const sidePath = `M${f1(x1)},${f1(sR)}L${f1(X1)},${f1(bR)}L${X1},${bot + dY}L${f1(x1)},${bot}Z`;
      el.select('.w-side').attr('d', wet ? sidePath : null);
      el.select('.w-sideshade').attr('d', wet ? sidePath : null);
      el.select('.w-back').attr('d', wet ? `M${f1(fr[0][0])},${f1(fr[0][1])}L${pp(back)}` : null);   // links geschlossen
      el.select('.w-surf').attr('d', wet ? 'M' + pp(fr) : null);
      { const yS = wet ? sR : bot - 1, yB = wet ? bR : bot + dY - 1;   // Umriss nur um den Wasserkörper (Vorderseite + Seitenfläche)
        el.select('.basin-cap').attr('d', `M${P.l - 4},${bot}H${f1(x1)}V${f1(yS)}L${X1},${f1(yB)}V${bot + dY}L${f1(x1)},${bot}`)
          .attr('stroke', '#fff').attr('fill', 'none').attr('stroke-linejoin', 'round'); }   // weisse, eckige Linie: Boden und rechte Wand, links die Y-Achse
      // Anteile der ausgewählten Gletscher als farbige Schichten von unten im Wasser
      // Anteile der ausgewählten Gletscher als senkrechte Spalten von links (Breite = Anteil am Schmelzwasser)
      let xAcc = x0;
      const lay = sel.map((g, k) => {
        const lost = vol0(g) * (1 - share(g, yearF)), part = lost / Math.max(1e-9, level * VTOT), w = part * (x1 - x0);
        const o = { g, k, lost, part, xa: xAcc, w };
        xAcc += w; return o;
      });
      const lg = el.select('.layers').attr('clip-path', null).selectAll('g.lay').data(lay, d => d.g.id).join(en => {
        const q = en.append('g').attr('class', 'lay'); q.append('rect'); q.append('line'); q.append('text').attr('class', 'layerlbl'); return q;
      });
      // Anteile als schraffierte Quader nebeneinander von links, über die ganze Wassertiefe (Breite = Anteil)
      lg.select('rect').attr('display', 'none');
      lg.select('line').attr('display', 'none');
      const dep = 16, dz = dep * 0.6;                           // Tiefe der Quader (schräge Oberkante)
      const wave = (xa, xb, dy) => d3.range(0, 41).map(i => { const x = xa + (xb - xa) * i / 40; return [x + dy * dep / dz, surf + wy(x) - dy]; });
      const P2 = pts => pts.map(p => f1(p[0]) + ',' + f1(p[1])).join('L');
      lg.selectAll('path.box').data(d => [d]).join('path').attr('class', 'box').attr('clip-path', `url(#clip-${b.key})`)
        .attr('fill', d => selCol(d.g)).attr('fill-opacity', 0.45)
        .attr('stroke', d => selCol(d.g)).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
        .attr('stroke-dasharray', d => SEL_DASH[d.k] === 'none' ? null : SEL_DASH[d.k]).attr('stroke-linecap', d => d.k === 2 ? 'round' : null)
        .attr('d', d => { const xa = d.xa, xb = d.xa + Math.max(2, d.w), f = wave(xa, xb, 0), bk = wave(xa, xb, dz);
          // Vorderseite mit Wellen-Oberkante, Deckfläche bis zur hinteren Welle, rechte Seite
          return `M${P2(f)}L${f1(xb)},${f1(bot - 2)}L${f1(xa)},${f1(bot - 2)}Z` +
            `M${P2(f)}L${P2(bk.slice().reverse())}Z` +
            `M${f1(xb)},${f1(f[40][1])}L${f1(bk[40][0])},${f1(bk[40][1])}L${f1(bk[40][0])},${f1(bot - 2 - dz)}L${f1(xb)},${f1(bot - 2)}Z`; });
      lg.selectAll('path.boxtop').remove();
      // Anteil je Gletscher: nur die Zahl, links am Quader über der Oberkante, in der Markierungsfarbe
      const pctTxt = p => p < 0.01 ? '<1 %' : `${Math.round(p * 100)} %`;
      lg.selectAll('line.lead').remove();
      lg.selectAll('text.cubelbl').data(d => [d]).join('text').attr('class', 'cubelbl')
        .style('fill', d => selCol(d.g)).style('text-anchor', 'start')
        .text(d => t('davon', { p: pctTxt(d.part) }));
      el.select('.cap100').text(null);
      const bn = el.select('.bname').attr('text-anchor', 'end').style('text-anchor', 'end').attr('x', x1).attr('y', bot + 20)
        .text(t('meltedAxis', { y: Y0 }));   // unten rechts: Beschriftung ohne Zahl
            // alle Zahlen im gleichen Abstand über dem Wasser; bei Platzmangel nach rechts statt nach oben ausweichen
      { let xr = -1e9; const yL = surf - 16;
        lg.each(function (d) {
          const t = d3.select(this).select('text.cubelbl'), w = t.node().getComputedTextLength();
          const x = Math.min(Math.max(d.xa + 2, xr), x1 - w - 4); xr = x + w + 10;
          t.attr('x', x).attr('y', yL);
        });
      }
      lg.select('text').attr('display', 'none');
      // Beschriftungen nebeneinander, bei Bedarf in mehreren Zeilen über dem Becken
      { let x = x0 + 8, row = 0; const rows = [];
        lg.select('text').each(function () { const w = this.getComputedTextLength() + 16; if (x + w > x1) { x = x0 + 8; row++; } rows.push([x, row]); x += w; });
        const nRows = rows.length ? rows[rows.length - 1][1] + 1 : 0;
        lg.select('text').attr('x', (d, i) => rows[i][0]).attr('y', (d, i) => top - 10 - (nRows - 1 - rows[i][1]) * 17); }
      // Gesamtbetrag im Becken über dem Wasser (rechts, damit er die Gletscher-Anteile nicht stört)

      const ty = Math.max(top + 36, Math.min(bot - 44, surf + 30));
      el.select('.big').attr('x', x1 - 16).attr('y', Math.min(bot - 16, Math.max(surf + 40, top + 40))).text(b.big);   // Prozentzahl rechts im Wasser
      el.selectAll('.bsub').each(function (_, i) {
        const t = d3.select(this).attr('x', x1 - 12).attr('y', ty + 18 + i * 16).text(b.sub[i] || '').attr('display', null);
        if (this.getComputedTextLength() > x1 - x0 - 20) t.attr('display', 'none');
      });
    });
  }
  const basinAt = x => basins.find(b => x >= b.x0 && x <= b.XF) || basins[0];

  // ---------- Ziehen: die anderen rücken zur Seite; Klick = vergleichen ----------
  const resetBtn = document.getElementById('resetOrder');
  // Ziehen: in der Nähe der Mitte eines anderen Zapfens rastet er darauf ein (Silhouetten vergleichen),
  // dazwischen rücken die anderen zur Seite. Einen gestapelten Zapfen zieht man einfach wieder weg.
  let snapT = null;
  const baseOf = g => g.onto || g;
  const setSnap = t => { if (snapT === t) return; if (snapT) snapT.el.classed('snaptarget', false); snapT = t; if (t) t.el.classed('snaptarget', true); };
  const drag = d3.drag().clickDistance(5)
    .on('start', function (e, g) { g.dx0 = 0; dragOrder = [...order.alle]; })
    .on('drag', function (e, g) {
      g.dx0 += Math.abs(e.dx);
      if (g.dx0 < 5) return;
      if (!g.dragging) {
        g.dragging = true; d3.select(this).raise(); tipEl.hidden = true;
        if (g.onto) { const o = order.alle; o.splice(o.indexOf(g.onto) + 1, 0, g); g.onto = null; updateStack(); relayout(); }   // aus dem Stapel lösen
        G.filter(h => h.onto === g).forEach(h => h.el.raise());
        placeSlots(false);
      }
      const gr = g.gr;
      g.xC = Math.max(gr.x0, Math.min(gr.x1 - wIce * 0.6, g.xC + e.dx));
      const others = order.alle.filter(h => h !== g && !G.some(k => k.onto === g && k === h));
      const snapR = Math.max(8, gr.slot * 0.2);
      const near = others.find(h => Math.abs(h.xT - g.xC) < snapR);
      const stackN = h => 1 + G.filter(k => k.onto === baseOf(h)).length;   // höchstens drei übereinander
      setSnap(near && !G.some(k => k.onto === g) && stackN(near) < 3 ? near : null);
      dragHint(e.sourceEvent, snapT ? 'hintDrop' : 'hintDrag');
      if (near) return;                                       // über einem Zapfen: nicht umsortieren
      const o = order.alle, i = o.indexOf(g), j = others.filter(h => h.xT < g.xC).length;
      if (j !== i) { o.splice(i, 1); o.splice(j, 0, g); placeSlots(false); resetBtn.hidden = false; }
    })
    .on('end', function (e, g) {
      g.dragging = false; dragHint(null);
      if (snapT) { if (!preStack) preStack = dragOrder; const o = order.alle; o.splice(o.indexOf(g), 1); g.onto = baseOf(snapT); setSnap(null); resetBtn.hidden = false; const grp = [g.onto, ...G.filter(h => h.onto === g.onto)].slice(0, 3); sel = grp; updateSel(); updateStack(); relayout(); openSide(); }
      dragHint(null);
    });
  // Hinweis neben dem Zeiger beim Ziehen
  const hintEl = document.createElement('div'); hintEl.className = 'draghint'; hintEl.hidden = true; wrap.appendChild(hintEl);
  function dragHint(ev, key) {
    if (!ev || !key) { hintEl.hidden = true; return; }
    const r = wrap.getBoundingClientRect(), p = ev.touches ? ev.touches[0] : ev;
    hintEl.textContent = t(key); hintEl.classList.toggle('on', key === 'hintDrop'); hintEl.hidden = false;
    hintEl.style.left = (p.clientX - r.left + 16) + 'px'; hintEl.style.top = (p.clientY - r.top - 34) + 'px';
  }
  // nach Stapeln/Lösen: Breiten neu verteilen, ohne zu springen
  function relayout() {
    const n = Math.max(1, order.alle.length), avail = P.r - P.l - 44, slot = Math.min(150, avail / n);
    wIce = Math.max(10, Math.min(64, slot * 0.66, slot - 22));
    groups = [{ c: 'alle', x0: P.l + 44, x1: P.l + 44 + slot * n, slot }];
    placeSlots(false); drawStatic(); drawnYear = NaN;
  }
  function unstackAll() {
    if (!G.some(g => g.onto)) return;
    const back = preStack;
    G.filter(g => g.onto).forEach(g => { const o = order.alle; o.splice(o.indexOf(g.onto) + 1, 0, g); g.onto = null; });
    if (back) { const cur = new Set(order.alle); order.alle = [...back.filter(g => cur.has(g)), ...order.alle.filter(g => !back.includes(g))]; }
    updateStack(); relayout(); placeLabels();
  }
  // Klick ausserhalb der Zapfen löst die Übereinanderlegung wieder (ausser Play-Knopf und Seitenleiste)

  function openSide() { side.classList.remove('closed'); sideToggle.setAttribute('aria-expanded', 'true'); }
  function closeSide() { side.classList.add('closed'); sideToggle.setAttribute('aria-expanded', 'false'); }
  function updateStack() {
    G.forEach(g => g.el.classed('stacked', !!g.onto).classed('stackbase', G.some(h => h.onto === g)));
    G.filter(g => g.onto).forEach(g => g.el.raise());
    if (!G.some(g => g.onto)) preStack = null;
    styleStack();
  }
  // Overlay: unten der Zapfen, darüber nur noch je eine Linie (gestrichelt / gepunktet) in der Auswahlfarbe
  function styleStack() {
    G.forEach(g => {
      const b = g.el.select('.ice-body'), k = sel.indexOf(g);
      if (g.onto) { const d = k >= 0 ? SEL_DASH[k] : '7 5'; b.style('stroke', selCol(g), 'important').style('stroke-dasharray', d === 'none' ? 'none' : d, 'important'); }
      else b.style('stroke', null).style('stroke-dasharray', null);
    });
  }
  var preStack = null, dragOrder = null;   // Reihenfolge vor dem Übereinanderlegen, damit die Zapfen an ihren alten Ort zurückkehren
  const rememberOrder = () => { if (!preStack) preStack = [...order.alle]; };
  // Klick zählt nur auf dem Zapfen selbst (innerhalb des Umrisses von 1915, mit etwas Spielraum); daneben = alles abwählen
  const onIcicle = (e, g) => {
    const gh = g.el.select('.ghost').node(), m = gh.getScreenCTM(); if (!m) return true;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const pt = gh.ownerSVGElement.createSVGPoint(); pt.x = p.x; pt.y = p.y;
    if (gh.isPointInFill(pt)) return true;
    for (const dx of [-8, 8]) { pt.x = p.x + dx; if (gh.isPointInFill(pt)) return true; }
    return false;
  };
  ic.call(drag).on('click', (e, g) => { e.stopPropagation(); if (onIcicle(e, g)) toggleSel(g); else { unstackAll(); if (sel.length) { sel = []; updateSel(); } } });
  resetBtn.onclick = () => { G.forEach(g => { g.onto = null; }); updateStack(); sortOrders(); relayout(); };
  document.getElementById('sortBy').onchange = e => { sortKey = e.target.value; sortOrders(); placeSlots(false); };
  document.querySelectorAll('.segbtn').forEach(bt => bt.addEventListener('click', () => {
    document.querySelectorAll('.segbtn').forEach(o => o.setAttribute('aria-pressed', o === bt));
    sortKey = bt.dataset.v; sortOrders(); placeSlots(false);
  }));
  document.getElementById('lineUnit').onchange = e => { lineUnit = +e.target.value; drawStatic(); updateSel(); drawnYear = NaN; lineNote();
    const ll = document.getElementById('lineLbl'); if (ll) ll.textContent = fmt(lineUnit, lineUnit < 0.1 ? 2 : lineUnit < 1 ? 1 : 0); };
  function lineNote() {
    const dense = G.filter(g => shown[g.cat] && g.lineDense).map(g => g.name), none = G.filter(g => shown[g.cat] && vol0(g) < lineUnit).length;
    document.getElementById('lineNote').textContent =
      (dense.length ? t('dense', { l: dense.join(', ') }) : '') +
      (none ? t('noline', { n: none, v: fmt(lineUnit, 2) }) : '');
  }

  // Legende = Filter
  d3.select('#legend').selectAll('button').data(CATS).join('button')
    .attr('type', 'button').attr('class', 'chip').attr('aria-pressed', 'true').style('--c', c => CAT[c].col)
    .attr('title', c => G.filter(g => g.cat === c).map(g => g.name).join(', '))
    .html(c => `<i></i><b>${CAT[c].name}</b><span>${CAT[c].range}</span>`)
    .on('click', function (e, c) {
      if (shown[c] && CATS.filter(k => shown[k]).length === 1) return;
      shown[c] = !shown[c]; this.setAttribute('aria-pressed', shown[c]);
      sel = sel.filter(g => shown[g.cat]); sortOrders(); layout(); updateSel();
    });

  // ---------- Ton (wie früher): ein Tropfen = ein Klang. Grosse Gletscher tief, kleine hoch (Pentatonik) ----------
  [...G].sort((a, b) => b.v0 - a.v0).forEach((g, r) => {
    const idx = Math.round(r * 10 / Math.max(1, G.length - 1));   // grösster tief … kleinster 2 Oktaven höher (max. ca. 1300 Hz)
    g.pitch = 300 * Math.pow(2, ([0, 2, 4, 7, 9][idx % 5] + 12 * Math.floor(idx / 5)) / 12);
  });
  let ac = null, master = null, verb = null, soundOn = true, lastPlink = 0;
  function initAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 2.8), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb = ac.createConvolver(); verb.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.7; verb.connect(wet); wet.connect(master);
  }
  function drip(g, size, x) {
    if (!soundOn || !ac || ac.state !== 'running') return;
    const now = ac.currentTime; if (now - lastPlink < 0.045) return; lastPlink = now;
    // Wassertropfen: kurzer «Plopp» – Blasenresonanz mit schnell steigender Tonhöhe, dazu ein leiser Aufschlag
    const f0 = g.pitch * 0.55 * (0.97 + Math.random() * 0.06), vol = 0.2 * (0.65 + 0.35 * Math.min(1, size / 6));
    const out = ac.createGain(); out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(vol, now + 0.004); out.gain.exponentialRampToValueAtTime(vol * 0.35, now + 0.05);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    { const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f0 * 0.6, now); o.frequency.exponentialRampToValueAtTime(f0 * 1.9, now + 0.06); o.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.25);
      o.connect(out); o.start(now); o.stop(now + 0.3); }
    { const n = Math.floor(ac.sampleRate * 0.012), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain();
      src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.2; ng.gain.value = vol * 0.5;
      src.connect(bp); bp.connect(ng); ng.connect(out); src.start(now); }
    let node = out;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, (x / W) * 1.6 - 0.8)); out.connect(p); node = p; }
    node.connect(master);
    const send = ac.createGain(); send.gain.value = 0.9; node.connect(send); send.connect(verb);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { if (soundOn) initAudio(); }, { passive: true }));
  const soundBtn = document.getElementById('sound');
  // Musik-Icon: zeigt den Zustand, Beschriftung für Screenreader/Tooltip
  function setSoundBtn() { soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.classList.toggle('off', !soundOn); const l = soundOn ? t('soff') : t('son'); soundBtn.title = l; soundBtn.setAttribute('aria-label', l); }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; if (soundOn) initAudio();
    setSoundBtn();
  });

  // Tropfenform: oben spitz, unten rund (Mittelpunkt des runden Teils bei 0,0)
  const teardrop = (r, s) => `M0,${f1(-2.3 * r * s)}C${f1(0.32 * r)},${f1(-1.45 * r * s)} ${f1(r)},${f1(-0.75 * r)} ${f1(r)},0` +
    `A${f1(r)},${f1(r)} 0 0 1 ${f1(-r)},0C${f1(-r)},${f1(-0.75 * r)} ${f1(-0.32 * r)},${f1(-1.45 * r * s)} 0,${f1(-2.3 * r * s)}Z`;

  // ---------- Animation ----------
  const ripples = [];
  let last = performance.now(), ready = false;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!ready) { ready = layout(); if (ready) { updateSel(); lineNote(); } requestAnimationFrame(frame); return; }
    if (playing && now - lastStep > 400) { lastStep = now; if (yearTarget >= Y1) setPlaying(false); else setYear(yearTarget + 1); }
    yearF += (yearTarget - yearF) * (REDUCED ? 1 : 1 - Math.exp(-dt * 3));
    if (Math.abs(yearTarget - yearF) < 0.002) yearF = yearTarget;
    level += (val(D.melted, yearF) - level) * (REDUCED ? 1 : 1 - Math.exp(-dt * 1.8));

    drawBasins(now);

    G.forEach(g => {
      if (g.onto && g.onto.dragging) g.xC = g.onto.xC;
      else if (!g.dragging && Math.abs(g.xT - g.xC) > 0.05) g.xC += (g.xT - g.xC) * (REDUCED ? 1 : 1 - Math.exp(-dt * 9));
      g.el.attr('transform', `translate(${f1(g.xC)},${P.t})`);
    });
    placeLabels();
    const redraw = yearF === yearTarget ? yearF !== drawnYear : !(Math.abs(yearF - drawnYear) < 0.05);
    G.forEach(g => {
      const s = share(g, yearF), L = Math.max(0.5, s * hp), w = wIce * 0.9;
      g.tipX = g.xC; g.tipY = P.t + L + 2;
      g.gone = s < 0.015; g.el.classed('gone', g.gone);       // ab 1 % (gerundet) verschwindet der Zapfen ganz                              // unter 1 %: Zapfen verschwindet
      if (!redraw) return;
      const sh = shape(g, w, L, g.lineEvery);
      g.tipR = sh.tipR;
      g.el.select('.ice-body').attr('d', sh.body); g.el.select('.ice-root').attr('d', sh.body);
      g.el.select('.ice-shine').attr('d', sh.shine);
      g.el.select('.ice-lines').attr('d', sh.lines);
      g.el.select('.ice-rim').attr('d', sh.rim);
    });
    if (redraw) drawnYear = yearF;

    // Tropfen: jeder Tropfen steht für 2 % des Eises dieses Gletschers (seit 1915)
    for (const g of G) {
      const s = g.drop, sh = share(g, yearF);
      g.show = false;
      if (!playing) {   // pausiert: es tropft im aktuellen Schmelztempo weiter (1 Jahr ≈ 0,4 s wie beim Abspielen)
        const yr = Math.min(Y1, Math.max(Y0 + 1, yearF)), perYear = Math.max(0, share(g, yr - 1) - share(g, yr));
        g.pend = (g.pend || 0) + perYear / 0.02 * dt / 0.4;
      } else if (g.lastShare == null || yearF < (g.lastYear ?? yearF)) g.pend = Math.min(g.pend || 0, 0.9);
      else g.pend = (g.pend || 0) + Math.max(0, g.lastShare - sh) / 0.02;
      g.lastShare = sh; g.lastYear = yearF;
      if (s.state !== 'fall' && (REDUCED || !shown[g.cat] || g.gone || g.dragging)) { s.state = 'hang'; s.k = 0; continue; }
      const b = basinAt(g.tipX), tipR = g.tipR || 3;
      if (s.state === 'hang') {
        // Bildung: erst eine kleine Kugel, die wächst, dann zieht sie sich zum Tropfen in die Länge
        const target = Math.min(1, g.pend);
        s.k = (s.k || 0) + (target - (s.k || 0)) * Math.min(1, dt * 4);
        const k = s.k, sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
        if (k < 0.04) continue;
        s.r = Math.max(0.8, tipR * (0.28 + 0.72 * Math.sqrt(k)));
        s.str = 0.44 + 0.85 * sm((k - 0.45) / 0.55);
        g.show = true; s.x = g.tipX; s.y = g.tipY - tipR * 0.5 + s.r * (s.str * 2.3 * 0.55 + 0.45);
        if (g.pend >= 1 && k > 0.97) {
          // Aufprallort: irgendwo auf der Wasseroberfläche zwischen vorne und hinten
          const zhi = Math.min(1, (b.surf - g.tipY - 8) / b.DY, (g.tipX - b.x0) / b.DX), zlo = Math.max(0, (g.tipX - b.XF) / b.DX);
          if (zhi < zlo || g.tipY > b.surf - 6) { g.pend = 0.5; s.k = 0.5; }
          else {
            g.pend -= 1;
            s.z = zlo + Math.random() * (zhi - zlo); s.land = b.surf - b.DY * s.z; s.state = 'fall';
            s.vy = 20 + Math.random() * 60; s.gk = 0.8 + Math.random() * 0.4;
          }
        }
      } else {
        s.vy += 900 * s.gk * dt; s.y += s.vy * dt;
        g.show = true; s.str = 1.29 + Math.min(0.6, s.vy / 900);
        if (s.y >= s.land) {
          // Aufprall: zwei Ringe, eine kleine Krone aus Spritzern und ein Rückstoss-Tröpfchen
          const parts = d3.range(5 + Math.round(Math.random() * 3)).map(() => { const an = Math.PI * (0.15 + 0.7 * Math.random()); return { vx: Math.cos(an) * (25 + Math.random() * 45), vy: -Math.sin(an) * (60 + Math.random() * 70), r: 0.5 + Math.random() * 0.8 }; });
          parts.push({ vx: 0, vy: -(90 + Math.random() * 40), r: Math.max(0.9, s.r * 0.45) });
          ripples.push({ x: s.x, y: s.land, z: s.z, age: 0, r: s.r, parts });
          drip(g, s.r, s.x);
          s.state = 'hang'; s.k = 0;
        }
      }
    }
    const dj = dropG.selectAll('g.drop').data(G.filter(g => g.show), g => g.id).join(en => {
      const q = en.append('g').attr('class', 'drop');
      q.append('path').attr('class', 'd-body').attr('fill', 'url(#dropBody)').attr('stroke', '#f2fbff').attr('stroke-opacity', .85).attr('stroke-width', .45);
      q.append('path').attr('class', 'd-glow').attr('fill', 'url(#dropGlow)');
      q.append('path').attr('class', 'd-base').attr('fill', 'none').attr('stroke', '#fff').attr('stroke-opacity', .75).attr('stroke-linecap', 'round');
      q.append('ellipse').attr('class', 'd-hi').attr('fill', '#fff').attr('fill-opacity', .95);
      q.append('path').attr('class', 'd-star').attr('stroke', '#fff').attr('stroke-linecap', 'round');
      return q;
    }).attr('transform', g => `translate(${f1(g.drop.x)},${f1(g.drop.y)})`);
    dj.each(function (g) {
      const r = 1.3 * g.drop.r * (g.drop.state === 'fall' ? 1 - 0.2 * g.drop.z : 1), d = teardrop(r, g.drop.str), q = d3.select(this);
      q.select('.d-body').attr('d', d);
      // dunkle Brechung: kleinere Tropfenform etwas nach oben versetzt
      q.select('.d-glow').attr('d', teardrop(r * .62, g.drop.str)).attr('transform', `translate(0,${f1(-.12 * r)})`);
      // heller Lichtbogen unten innen
      q.select('.d-base').attr('stroke-width', Math.max(.3, r * .06)).attr('stroke-opacity', .7)
        .attr('d', `M${f1(-.7 * r)},${f1(.15 * r)}Q0,${f1(.92 * r)} ${f1(.7 * r)},${f1(.15 * r)}`);
      // Glanzpunkt oben links und kleiner Funkelstern
      const hx = -.42 * r, hy = -.5 * r * g.drop.str;
      q.select('.d-hi').attr('cx', f1(hx)).attr('cy', f1(hy)).attr('rx', f1(.09 * r)).attr('ry', f1(.16 * r)).attr('transform', `rotate(25 ${f1(hx)} ${f1(hy)})`);
      const L = r * .32; q.select('.d-star').attr('stroke-width', Math.max(.2, r * .035)).attr('stroke-opacity', .55)
        .attr('d', `M${f1(hx - L)},${f1(hy)}L${f1(hx + L)},${f1(hy)}M${f1(hx)},${f1(hy - L)}L${f1(hx)},${f1(hy + L)}`);
    });
    for (const r of ripples) r.age += dt;
    while (ripples.length && ripples[0].age > 1.6) ripples.shift();
    const persp = r => 1 - 0.3 * (r.z || 0);   // hinten kleiner
    const rings = ripples.flatMap(r => [0, 0.22, 0.5].map((d, i) => ({ r, a: r.age - d, i }))).filter(o => o.a > 0);
    rippleG.selectAll('ellipse.ripple').data(rings).join('ellipse').attr('class', 'ripple')
      .attr('cx', o => o.r.x).attr('cy', o => o.r.y)
      .attr('rx', o => (2 + o.a * (26 - o.i * 6)) * persp(o.r)).attr('ry', o => (2 + o.a * (26 - o.i * 6)) * 0.2 * persp(o.r))
      .attr('stroke-width', o => (1.3 - o.i * 0.35) * (1 - o.a / 1.6)).attr('opacity', o => Math.max(0, 0.85 * (1 - o.a / 1.4)));
    const sp = ripples.filter(r => r.age < 0.75).flatMap(r => r.parts.map(p => {
      const t = r.age, y = r.y + (p.vy * t + 0.5 * 420 * t * t) * persp(r);
      return { x: r.x + p.vx * t * persp(r), y, rr: p.r * persp(r), o: y > r.y + 1 ? 0 : 0.9 * (1 - t / 0.75) };
    }));
    rippleG.selectAll('circle.splash').data(sp).join('circle').attr('class', 'splash').attr('fill', '#eaf8ff')
      .attr('cx', p => p.x).attr('cy', p => p.y).attr('r', p => p.rr).attr('opacity', p => p.o);
    requestAnimationFrame(frame);
  }

  // ---------- Sprache umschalten ----------
  const I18N_SEL = '.kicker, .factsrc, .kpisrc, .lineexp p, .howlist li, .hero-sub, .hero-lead, .hero-how, .info-title, .info-src, .kpis b, .kpis span, .cols h2, .cols li, .scrollcue, #cmpHint, #clearSel, #infoPanel h3, #infoPanel .pop-row, #infoPanel .pop-row > .lt, #menuPanel h3, #menuPanel .mlabel, .flabel, .sbtn[data-s], .segbtn, #lineUnit option, #resetOrder, details summary, details p';
  const i18nEls = [...document.querySelectorAll(I18N_SEL)].map(el => ({ el, de: el.innerHTML.trim() }));
  function applyLang(l) {
    if (!IN.langs.includes(l)) return;
    LANG = l; try { localStorage.setItem('glacicles-lang', l); } catch (e) {}
    document.documentElement.lang = l === 'rm' ? 'rm' : l;
    i18nEls.forEach(({ el, de }) => { const tr = IN.S[de]; if (tr) el.innerHTML = tr[LI()] || de; });
    const lu = document.getElementById('lineUnit'), ll = document.getElementById('lineLbl');
    if (ll && lu) ll.textContent = fmt(+lu.value, +lu.value < 0.1 ? 2 : +lu.value < 1 ? 1 : 0);
    document.querySelectorAll('.langbtn').forEach(b => { b.title = t('lang'); b.setAttribute('aria-label', t('lang')); });
    document.querySelectorAll('.langmenu button').forEach(b => b.setAttribute('aria-current', b.dataset.lang === l));
    d3.select('#legend').selectAll('button').html(c => `<i></i><b>${CAT[c].name}</b><span>${CAT[c].range}</span>`);
    document.querySelectorAll('[data-tip]').forEach(b => { const s = t(b.dataset.tip); b.setAttribute('data-tiptxt', s); b.setAttribute('aria-description', s); });
    setSoundBtn();
    obsMark.textContent = t('obs', { y: YO });
    lineNote(); if (ready) { layout(); updateSel(); } updateSide();
    document.querySelectorAll('#mirrorFilters .mlabel').forEach(p => { p.textContent = t(p.dataset.k); }); if (window.__updLinePills) window.__updLinePills(); setYear(yearTarget); drawnYear = NaN;
  }
  document.querySelectorAll('.langwrap').forEach(w => {
    const btn = w.querySelector('.langbtn'), menu = w.querySelector('.langmenu');
    btn.addEventListener('click', e => { e.stopPropagation(); document.querySelectorAll('.langmenu').forEach(m => { if (m !== menu) m.hidden = true; }); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', !menu.hidden); });
    menu.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button[data-lang]'); if (b) { applyLang(b.dataset.lang); menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
  });
  addEventListener('click', () => document.querySelectorAll('.langmenu').forEach(m => { m.hidden = true; }));
  addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.langmenu').forEach(m => { m.hidden = true; }); });

  // ---------- Zeitstrahl ----------
  const yearEl = document.getElementById('year'), bubble = document.getElementById('yearBubble');
  yearEl.min = Y0; yearEl.max = Y1;
  document.querySelector('.end.start').textContent = Y0; document.querySelector('.end.finish').textContent = Y1;
  const placeBubble = () => { const x = 14 + (yearTarget - Y0) / (Y1 - Y0) * (yearEl.clientWidth - 28), hw = bubble.offsetWidth / 2;
    bubble.style.left = Math.max(hw, Math.min(yearEl.clientWidth - hw, x)) + 'px'; };   // am Rand nicht abschneiden
  const trackEl = document.getElementById('track'), obsMark = document.getElementById('obsMark');
  obsMark.textContent = t('obs', { y: YO });
  function placeObs() {
    const w = yearEl.clientWidth, x = 14 + (YO - Y0) / (Y1 - Y0) * (w - 28);
    obsMark.style.left = x + 'px'; trackEl.style.setProperty('--obs', x + 'px');
  }
  function updStat() {
    const m = val(D.melted, yearTarget);
    document.getElementById('statPct').textContent = yearTarget;   // grosse Jahreszahl
    document.getElementById('statTxt').textContent = t('meltShort', { p: pct(m) + ' %' });
  }
  let sideYear = NaN;
  function setYear(y) {
    yearTarget = Math.max(Y0, Math.min(Y1, Math.round(y))); yearEl.value = yearTarget;
    bubble.innerHTML = yearTarget + (yearTarget > YO ? `<small>${t('proj', { s: SCEN[scen].name, t: SCEN[scen].temp })}</small>` : ''); placeBubble();
    placeBubble(); placeObs(); updStat();
    if (yearTarget !== sideYear) { sideYear = yearTarget; updateSide(); }
  }
  addEventListener('resize', placeObs);
  // Szenario-Knöpfe
  document.querySelectorAll('.sbtn[data-s]').forEach(btn => btn.addEventListener('click', () => {
    scen = btn.dataset.s; project(scen);
    document.querySelectorAll('.sbtn[data-s]').forEach(b => b.setAttribute('aria-pressed', b === btn));
    setYear(yearTarget);   // Zeitstrahl bleibt beim aktuellen Jahr; nur die Projektion ändert sich
    drawnYear = NaN;
  }));
  yearEl.addEventListener('input', () => { setPlaying(false); setYear(+yearEl.value); });
  const playBtn = document.getElementById('play'), playIcon = document.getElementById('playIcon');
  function setPlaying(on) {
    playing = on; lastStep = performance.now();
    playIcon.setAttribute('d', on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z');
    playBtn.setAttribute('aria-label', on ? 'Zeitraffer anhalten' : 'Zeitraffer abspielen');
  }
  playBtn.addEventListener('click', () => { if (!playing && yearTarget >= Y1) setYear(Y0); setPlaying(!playing); });

  // Seitenleiste ein-/ausklappen


  // ---------- Start ----------
  const q = new URLSearchParams(location.search);
  setYear(q.get('year') ? +q.get('year') : Y0);
  yearF = yearTarget; level = val(D.melted, yearF);
  sortOrders();
  new ResizeObserver(() => { if (layout()) { ready = true; updateSel(); lineNote(); } placeBubble(); }).observe(wrap);
  if (q.get('sel')) q.get('sel').split(',').forEach(i => { const g = G[+i]; if (g) sel.push(g); });
  // Icons oben rechts beim Scrollen ausblenden, nach dem Einrasten wieder zeigen
  { let st = 0; const done = () => document.body.classList.remove('scrolling');
    addEventListener('scroll', () => { document.body.classList.add('scrolling'); clearTimeout(st); st = setTimeout(done, 220); }, { passive: true });
    addEventListener('scrollend', () => { clearTimeout(st); done(); }); }
  // Alle Filter zusätzlich im aufklappbaren Menü (gespiegelte Knöpfe, bleiben synchron)
  { const mp = document.getElementById('mirrorFilters');
    if (mp) {
      const groups = [['flabelSize', '#legend button'], ['flabelSort', '.filterbar .sortpills .segbtn'], ['flabelFuture', '.scenrow .sbtn[data-s]']];
      groups.forEach(([lbl, q]) => {
        const p = document.createElement('p'); p.className = 'mlabel'; p.dataset.k = lbl; mp.appendChild(p);
        const row = document.createElement('div'); row.className = 'pills mirror'; mp.appendChild(row);
        document.querySelectorAll(q).forEach(orig => {
          const c = document.createElement('button'); c.type = 'button'; c.className = 'mbtn';
          const sync = () => { c.innerHTML = orig.innerHTML; c.setAttribute('aria-pressed', orig.getAttribute('aria-pressed')); if (orig.style.cssText) c.style.cssText = orig.style.cssText; };
          sync(); new MutationObserver(sync).observe(orig, { attributes: true, childList: true, subtree: true, characterData: true });
          c.onclick = e => { e.stopPropagation(); orig.click(); };
          row.appendChild(c);
        });
      });
    }
    // Linien-Einheit als Knöpfe
    const lu = document.getElementById('lineUnit'), lp = document.getElementById('linePills');
    if (lu && lp) { [...lu.options].forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mbtn'; b.dataset.v = o.value;
        b.onclick = e => { e.stopPropagation(); lu.value = o.value; lu.dispatchEvent(new Event('change')); }; lp.appendChild(b); });
      const upd = () => lp.querySelectorAll('button').forEach(b => { b.textContent = fmt(+b.dataset.v, +b.dataset.v < 0.1 ? 2 : +b.dataset.v < 1 ? 1 : 0) + ' km³'; b.setAttribute('aria-pressed', b.dataset.v === lu.value); });
      lu.addEventListener('change', upd); window.__updLinePills = upd; upd(); }
  }
  applyLang(LANG);
  requestAnimationFrame(frame);
})();
