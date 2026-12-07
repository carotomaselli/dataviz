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
  const SEL_COL = ['#ffd27a', '#ff9f6e', '#ff7fa8'];   // Alpenglühen: Gold, Apricot, Rosé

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
  let LANG = 'de'; try { const q = new URLSearchParams(location.search).get('lang') || localStorage.getItem('galicles-lang'); if (IN.langs.includes(q)) LANG = q; } catch (e) {}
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
  lg('water', 0, 0, 0, 1, [[0, '#9fddfc', .05], [0.5, '#2f5f86', .4], [1, '#14304a', .7]]);   // Wasser wird nach unten tiefer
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
  const P = { l: 60, r: 0, t: 142, b: 0 };                   // oben Platz für die schrägen Namen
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
  const labels = labelG.selectAll('text').data(G).join('text').attr('class', 'glabel').text(d => d.name);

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
      case 'len': return 1 - lenAt(g, y) / g.len[0];
      default: return vol0(g) * share(g, y);
    }
  }
  function sortOrders() {
    order.alle = G.filter(g => shown[g.cat]).sort((a, b) => metric(b, sortKey, yearTarget) - metric(a, sortKey, yearTarget));
    resetBtn.hidden = true;
  }
  function layout() {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    W = r.width; H = r.height;
    { const lens = labels.nodes().map(n => n.getComputedTextLength() * 1.06), maxL = Math.max(120, ...lens);
      const ic = document.querySelector('.topline .icons'), off = ic ? ic.getBoundingClientRect().bottom - svg.node().getBoundingClientRect().top : 0;
      P.t = Math.round(Math.max(0, off) + 20 + maxL * 0.7071 + 6); }   // 20 px Luft zwischen längstem Namen und Icons
    P.r = W - 22; P.b = H - 40;   // unten Platz für die Gesamt-Anschrift
    const bh = Math.max(86, (P.b - P.t) * 0.285);   // Becken 5 % flacher
    basinTop = P.b - bh; hp = basinTop - 40 - P.t;     // Eiszapfen nutzen den Platz fast ganz
    { const tl = document.querySelector('.topline'), vz = document.getElementById('viz');
      if (tl && vz) tl.style.paddingLeft = Math.max(8, svg.node().getBoundingClientRect().left - vz.getBoundingClientRect().left + P.l - 4) + 'px'; }
    const n = Math.max(1, order.alle.length), avail = P.r - P.l - 10;
    const slot = Math.min(150, avail / n);
    wIce = Math.max(10, Math.min(64, slot * 0.66, slot - 22));
    groups = [{ c: 'alle', x0: P.l + 10, x1: P.l + 10 + slot * n, slot }];   // eine Reihe, eine Achse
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
  }
  function moveInOrder(g, dir) {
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
    axisG.append('line').attr('x1', P.l - 4).attr('x2', P.l - 4).attr('y1', P.t).attr('y2', yP(100));
    ticks.forEach(v => {
      axisG.append('line').attr('x1', P.l - 10).attr('x2', P.l - 4).attr('y1', yP(v)).attr('y2', yP(v));
      axisG.append('text').attr('x', P.l - 14).attr('y', yP(v) + 4).attr('text-anchor', 'end').text(v + ' %');
    });
    // Achsentitel waagrecht über der Achse (gut lesbar)
    // Achsentitel im 45°-Winkel wie die Gletschernamen
    { const tr = t, tt = axisG.append('text').attr('class', 'title').attr('transform', `translate(${P.l - 34},${P.t - 14}) rotate(-45)`);
      tt.append('tspan').attr('x', 0).attr('dy', 0).text(tr('ax1'));
      tt.append('tspan').attr('x', 14).attr('dy', 15).text(tr('ax2', { y: Y0 })); }
    headG.html('');
    headG.append('line').attr('x1', P.l - 4).attr('x2', P.r).attr('y1', P.t).attr('y2', P.t).attr('stroke', '#fff').attr('stroke-width', 1.5);
    G.forEach(g => {
      const L = hp, every = lineUnit / vol0(g) * hp;
      g.lineDense = every < 3;                                 // zu dicht zum Zeichnen
      g.lineEvery = g.lineDense ? 0 : every;
      g.ghostShape = shape(g, wIce, L, g.lineEvery);
    });
    ic.select('.ghost').attr('d', g => g.ghostShape.body);
    ic.select('.hit').attr('x', -wIce / 2 - 6).attr('width', wIce + 12).attr('y', 0).attr('height', hp + 8);
  }
  function placeLabels() {
    labels.attr('display', g => shown[g.cat] ? null : 'none')
      .attr('transform', g => `translate(${f1(g.xC - 2)},${P.t - 8}) rotate(-45)`)   // Name schräg über dem Zapfen
      .classed('on', g => sel.includes(g)).style('fill', g => sel.includes(g) ? SEL_COL[sel.indexOf(g)] : g.col);
  }

  // ---------- Vergleich ----------
  const selList = document.getElementById('selList'), clearBtn = document.getElementById('clearSel');
  function toggleSel(g) {
    const i = sel.indexOf(g);
    if (i >= 0) sel.splice(i, 1);
    else { if (sel.length >= 3) sel.shift(); sel.push(g); }   // höchstens drei
    updateSel();
  }
  function updateSel() {
    ic.each(function (g) {
      const k = sel.indexOf(g), el = d3.select(this);
      el.select('.sel-outline').attr('d', null);
      el.select('.ice-body').style('stroke', g.col).style('stroke-width', 1.6).style('stroke-opacity', 1);
      el.select('.ghost').classed('selg', k >= 0).style('stroke', k >= 0 ? SEL_COL[k] : g.col).style('stroke-width', k >= 0 ? '2.6px' : null).style('filter', null);
      el.select('.badge').attr('display', 'none');                // keine Nummern auf den Zapfen
      el.select('.badge-c').attr('fill', SEL_COL[Math.max(0, k)]);
      el.select('.badge-t').text(k + 1);
      el.classed('dim', sel.length > 0 && k < 0);
    });
    const chips = document.getElementById('selChips') || document.createElement('div');
    chips.innerHTML = sel.map((g, k) => `<span class="chipsel" style="--c:${SEL_COL[k]}"><i></i>${esc(g.name)} <b data-i="${k}"></b>` +
      `<button type="button" aria-label="${esc(g.name)} entfernen" data-rm="${k}">×</button></span>`).join('');
    chips.querySelectorAll('[data-rm]').forEach(bt => bt.onclick = () => { sel.splice(+bt.dataset.rm, 1); updateSel(); });
    const hint = document.getElementById('cmpHint'); if (hint) hint.hidden = sel.length > 0;
    clearBtn.hidden = !sel.length;
    placeLabels();
  }
  clearBtn.onclick = () => { sel = []; updateSel(); };

  // Becken: links das Gesamtbecken, rechts je eines pro ausgewähltem Gletscher
  function basinBoxes() {
    const x0 = P.l, x1 = P.r, n = 0;                         // nur noch ein Becken; Auswahl wird darin markiert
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
        frac = Math.min(1, lost / all); col = SEL_COL[b.k]; name = `${b.k + 1}  ${g.name}`;
        big = `${fmt(frac * 100, frac < 0.1 ? 1 : 0)} %`;
        sub = ['des gesamten Schmelzwassers', `${fmtV(lost)} von ${fmt(all, 1)} km³`];
      }
      const R = Math.min(34, (bot - top) * 0.4, (b.x1 - b.x0) * 0.2);
      const surf = bot - frac * (bot - top);
      return { ...b, R, DX: 1, DY: 0.001, XF: b.x1, surf, frac, big, sub, name, col, bot, top, key: b.all ? 'all' : b.g.id };
    });
    const wy = x => REDUCED ? 0 : 1.8 * Math.sin(x * 0.03 + now * 0.0011) + 1.1 * Math.sin(x * 0.07 - now * 0.0015);
    const pp = arr => arr.map(p => f1(p[0]) + ',' + f1(p[1])).join('L');
    const bs = basinG.selectAll('g.basin').data(basins, b => b.key).join(enter => {
      const e = enter.append('g').attr('class', 'basin');
      e.append('clipPath').attr('id', b => 'clip-' + b.key).append('path');
      const w = e.append('g').attr('class', 'w-body').attr('clip-path', b => `url(#clip-${b.key})`);
      const t = w.append('g').attr('filter', 'url(#waterF)').attr('opacity', 0.9);
      t.append('path').attr('class', 'w-ice').attr('fill', 'url(#waterIce)');
      t.append('path').attr('class', 'w-depth').attr('fill', 'url(#water)');
      w.append('path').attr('class', 'w-lines').attr('fill', 'none').attr('stroke', '#e9fdff').attr('stroke-opacity', .4);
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
      const el = d3.select(this), { x0, x1, R, surf, bot, top } = b, wet = b.frac > 0.002;
      el.select('clipPath path').attr('d', capPath(x0, x1, top - 20, bot, R) + 'Z');
      const fr = [];
      for (let x = x0; x < x1; x += 14) fr.push([x, surf + wy(x)]);
      fr.push([x1, surf + wy(x1)]);
      const body = `M${pp(fr)}L${x1},${bot}L${x0},${bot}Z`;
      el.select('.w-ice').attr('d', wet ? body : null);
      el.select('.w-depth').attr('d', wet ? body : null);
      el.select('.w-surf').attr('d', wet ? 'M' + pp(fr) : null);
      // feine Linien im Wasser, wie die Linien auf dem Eis
      let wl = '';
      if (wet) for (let y = surf + 14; y < bot - 4; y += 14) {
        const pts = []; for (let x = x0 + 6; x < x1 - 6; x += 14) pts.push([x, y + wy(x + y) * 0.4]); wl += 'M' + pp(pts);
      }
      el.select('.w-lines').attr('d', wl || null);
      el.select('.basin-cap').attr('d', capPath(x0, x1, top, bot, R)).attr('stroke', b.col);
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
        .attr('fill', d => SEL_COL[d.k % SEL_COL.length]).attr('fill-opacity', 0.42)
        .attr('stroke', d => SEL_COL[d.k % SEL_COL.length]).attr('stroke-width', 1.8).attr('stroke-linejoin', 'round')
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
        .style('fill', d => SEL_COL[d.k]).style('text-anchor', 'start')
        .text(d => t('davon', { p: pctTxt(d.part) }));
      el.select('.cap100').attr('x', x1 - 6).attr('y', top - 6).text(t('cap100'));
      const bn = el.select('.bname').attr('text-anchor', 'start').style('text-anchor', 'start').attr('x', x0).attr('y', bot + 20)
        .text(t('melted', { p: b.big, y: Y0 }));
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
      el.select('.big').attr('x', x1 - 12).attr('y', ty).text(b.big);
      el.selectAll('.bsub').each(function (_, i) {
        const t = d3.select(this).attr('x', x1 - 12).attr('y', ty + 18 + i * 16).text(b.sub[i] || '').attr('display', null);
        if (this.getComputedTextLength() > x1 - x0 - 20) t.attr('display', 'none');
      });
    });
  }
  const basinAt = x => basins.find(b => x >= b.x0 && x <= b.XF) || basins[0];

  // ---------- Ziehen: die anderen rücken zur Seite; Klick = vergleichen ----------
  const resetBtn = document.getElementById('resetOrder');
  const drag = d3.drag().clickDistance(5)
    .on('start', function (e, g) { g.dx0 = 0; })
    .on('drag', function (e, g) {
      g.dx0 += Math.abs(e.dx);
      if (g.dx0 < 5) return;
      if (!g.dragging) { g.dragging = true; d3.select(this).raise(); tipEl.hidden = true; }
      const gr = g.gr;
      g.xC = Math.max(gr.x0, Math.min(gr.x1 - wIce * 0.6, g.xC + e.dx));
      const o = order.alle, i = o.indexOf(g), j = Math.max(0, Math.min(o.length - 1, Math.floor((g.xC - gr.x0) / gr.slot)));
      if (j !== i) { o.splice(i, 1); o.splice(j, 0, g); placeSlots(false); resetBtn.hidden = false; }
    })
    .on('end', function (e, g) { g.dragging = false; });
  ic.call(drag).on('click', (e, g) => toggleSel(g));
  resetBtn.onclick = () => { sortOrders(); placeSlots(false); };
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
    g.pitch = 330 * Math.pow(2, ([0, 2, 4, 7, 9][idx % 5] + 12 * Math.floor(idx / 5)) / 12);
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
    const f0 = g.pitch * (0.98 + Math.random() * 0.04), vol = 0.16 * (0.65 + 0.35 * Math.min(1, size / 6));
    const out = ac.createGain(); out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(vol, now + 0.005); out.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    [[1, 1], [2.01, 0.22]].forEach(([m, a]) => {
      const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; og.gain.value = a;
      o.frequency.setValueAtTime(f0 * m * 0.78, now); o.frequency.exponentialRampToValueAtTime(f0 * m * 1.25, now + 0.08);
      o.connect(og); og.connect(out); o.start(now); o.stop(now + 0.6);
    });
    let node = out;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, (x / W) * 1.6 - 0.8)); out.connect(p); node = p; }
    node.connect(master);
    const send = ac.createGain(); send.gain.value = 0.9; node.connect(send); send.connect(verb);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { if (soundOn) initAudio(); }, { passive: true }));
  const soundBtn = document.getElementById('sound');
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; if (soundOn) initAudio();
    soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.textContent = soundOn ? t('son') : t('soff');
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
      if (!g.dragging && Math.abs(g.xT - g.xC) > 0.05) g.xC += (g.xT - g.xC) * (REDUCED ? 1 : 1 - Math.exp(-dt * 9));
      g.el.attr('transform', `translate(${f1(g.xC)},${P.t})`);
    });
    placeLabels();
    const redraw = yearF === yearTarget ? yearF !== drawnYear : !(Math.abs(yearF - drawnYear) < 0.05);
    G.forEach(g => {
      const s = share(g, yearF), L = Math.max(0.5, s * hp), w = wIce * 0.9;
      g.tipX = g.xC; g.tipY = P.t + L + 2;
      if (!redraw) return;
      const sh = shape(g, w, L, g.lineEvery);
      g.tipR = sh.tipR;
      g.el.select('.ice-body').attr('d', sh.body); g.el.select('.ice-root').attr('d', sh.body);
      g.el.select('.ice-shine').attr('d', sh.shine);
      g.el.select('.ice-lines').attr('d', sh.lines);
      g.el.select('.ice-rim').attr('d', sh.rim);
    });
    if (redraw) drawnYear = yearF;

    // Tropfen: Takt nach Schmelztempo, Fallgeschwindigkeit zufällig
    const rates = G.filter(g => shown[g.cat]).map(g => rateAt(g, yearF));
    const rateMin = d3.min(rates), rateMax = d3.max(rates);
    for (const g of G) {
      const s = g.drop, rate = rateAt(g, yearF);
      g.show = false;
      if (REDUCED || !shown[g.cat] || share(g, yearF) < 0.01 || rate < 0.05 || g.dragging) { s.state = 'hang'; continue; }
      // Takt: schnellster Gletscher ca. alle 0,35 s, langsamster ca. alle 5 s (logarithmisch dazwischen)
      const rr = (rate - rateMin) / Math.max(1e-6, rateMax - rateMin);
      const b = basinAt(g.tipX), base = 6 * Math.pow(0.05, Math.max(0, Math.min(1, rr)));   // schnellstes ca. 0,3 s, langsamstes ca. 6 s
      if (!s.p) s.p = base * (0.8 + Math.random() * 0.4);            // leicht unregelmässig, Reihenfolge bleibt erkennbar
      const period = s.p;
      if (s.state === 'hang') {
        s.t += dt;
        const k = Math.min(1, Math.max(0, s.t) / (period * 0.85));
        s.r = Math.max(1.2, (g.tipR || 3) * (0.35 + 0.75 * k * k));
        g.show = true; s.x = g.tipX; s.y = g.tipY - (g.tipR || 3) * 0.6 + s.r * 2.3 * (0.6 + 0.4 * k); s.str = 1 + k * 0.25;
        if (k >= 1) {
          const zhi = Math.min(1, (b.surf - g.tipY - 8) / b.DY), zlo = Math.max(0, (g.tipX - b.XF) / b.DX);
          if (zhi < zlo || g.tipY > b.surf - 6) s.t = 0;
          else {
            s.z = zlo + Math.random() * (zhi - zlo); s.land = b.surf - b.DY * s.z; s.state = 'fall';
            s.vy = 40 + Math.random() * 220; s.gk = 0.55 + Math.random() * 0.9;      // zufällige Fallgeschwindigkeit
          }
        }
      } else {
        s.vy += 700 * s.gk * dt; s.y += s.vy * dt;
        g.show = true; s.str = 1 + Math.min(0.9, s.vy / 700);
        if (s.y >= s.land) {
          ripples.push({ x: s.x, y: s.land, z: s.z, age: 0, r: s.r });
          drip(g, s.r, s.x);
          s.state = 'hang'; s.t = -Math.random() * period; s.p = 0;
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
    rippleG.selectAll('ellipse').data(ripples).join('ellipse').attr('class', 'ripple')
      .attr('cx', r => r.x).attr('cy', r => r.y).attr('rx', r => (3 + r.age * 20) * (1 - 0.25 * r.z)).attr('ry', r => (1 + r.age * 3.5) * (1 - 0.25 * r.z))
      .attr('opacity', r => 0.9 * (1 - r.age / 1.6));
    requestAnimationFrame(frame);
  }

  // ---------- Sprache umschalten ----------
  const I18N_SEL = '.kicker, .hero-sub, .hero-lead, .kpis b, .kpis span, .cols h2, .cols li, .scrollcue, #cmpHint, #clearSel, #infoPanel h3, #infoPanel .pop-row, #menuPanel h3, #menuPanel .mlabel, .sbtn[data-s], .segbtn, #lineUnit option, #resetOrder, details summary, details p';
  const i18nEls = [...document.querySelectorAll(I18N_SEL)].map(el => ({ el, de: el.innerHTML.trim() }));
  function applyLang(l) {
    if (!IN.langs.includes(l)) return;
    LANG = l; try { localStorage.setItem('galicles-lang', l); } catch (e) {}
    document.documentElement.lang = l === 'rm' ? 'rm' : l;
    i18nEls.forEach(({ el, de }) => { const tr = IN.S[de]; if (tr) el.innerHTML = tr[LI()] || de; });
    const lu = document.getElementById('lineUnit'), ll = document.getElementById('lineLbl');
    if (ll && lu) ll.textContent = fmt(+lu.value, +lu.value < 0.1 ? 2 : +lu.value < 1 ? 1 : 0);
    document.querySelectorAll('.langbtn').forEach(b => { b.title = t('lang'); b.setAttribute('aria-label', t('lang')); });
    document.querySelectorAll('.langmenu button').forEach(b => b.setAttribute('aria-current', b.dataset.lang === l));
    d3.select('#legend').selectAll('button').html(c => `<i></i><b>${CAT[c].name}</b><span>${CAT[c].range}</span>`);
    soundBtn.textContent = soundOn ? t('son') : t('soff');
    obsMark.textContent = t('obs', { y: YO });
    lineNote(); if (ready) { layout(); updateSel(); } setYear(yearTarget); drawnYear = NaN;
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
    document.getElementById('statPct').textContent = `${pct(m)} %`;
    document.getElementById('statTxt').textContent = `${t(yearTarget <= YO ? 'stat_past' : 'stat_fut', { n: G.length, y: yearTarget })} (${fmt(m * VTOT, 1)} km³)` +
      (yearTarget > YO ? ` · ${t('proj', { s: SCEN[scen].name, t: SCEN[scen].temp })}` : '');
  }
  function setYear(y) {
    yearTarget = Math.max(Y0, Math.min(Y1, Math.round(y))); yearEl.value = yearTarget;
    bubble.innerHTML = yearTarget + (yearTarget > YO ? `<small>${t('proj', { s: SCEN[scen].name, t: SCEN[scen].temp })}</small>` : ''); placeBubble();
    placeBubble(); placeObs(); updStat();
  }
  addEventListener('resize', placeObs);
  // Szenario-Knöpfe
  document.querySelectorAll('.sbtn').forEach(btn => btn.addEventListener('click', () => {
    scen = btn.dataset.s; project(scen);
    document.querySelectorAll('.sbtn').forEach(b => b.setAttribute('aria-pressed', b === btn));
    if (yearTarget <= YO) setYear(YO + 74); else setYear(yearTarget);   // gleich in die Zukunft springen (2100)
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
  applyLang(LANG);
  requestAnimationFrame(frame);
})();
