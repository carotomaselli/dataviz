/* Schweizer Gletscher als tropfende Eiszapfen – d3.js
   Daten: data.js (erzeugt von build_data.py aus GLAMOS-CSVs) */
(() => {
  const D = window.GLACIER_DATA;
  const G = D.glaciers, Y0 = D.y0, Y1 = D.y1, YO = D.yObsEnd;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Grössengruppen: Farbe (Hover, Umriss, Vergleich) und Menge pro Linie ----------
  const GROUPS = D.groups || ['gross', 'mittel', 'klein'];
  const GI = {
    gross:  { label: 'Gross',  range: 'über 8 km²',  unit: 0.2,  color: 'var(--g-gross)' },
    mittel: { label: 'Mittel', range: '2 bis 8 km²', unit: 0.02, color: 'var(--g-mittel)' },
    klein:  { label: 'Klein',  range: 'unter 2 km²', unit: 0.01, color: 'var(--g-klein)' }
  };
  const DASH = ['', '7 4', '2 4'];      // 1., 2., 3. gewählter Gletscher (falls gleiche Gruppe)
  const MAX_SEL = 3;

  // ---------- Geometrie (viewBox-Einheiten) ----------
  const VB = { w: 1200, h: 650 };
  const P = { l: 84, r: 1164, t: 74, b: 600 };
  const W = P.r - P.l; let H = P.b - P.t;
  const DX = 0.085 * W;                 // Tiefe der Wasserblöcke (schräge Projektion)
  const DYf = () => Math.min(0.06 * H, 40);
  const LEN = 0.9;                      // alle Zapfen gleich lang: 100 % = 90 % der Höhe

  const svg = d3.select('#chart').attr('viewBox', `0 0 ${VB.w} ${VB.h}`);

  // Verläufe für durchscheinendes Eis, Wasser und Tropfen
  const defs = svg.append('defs');
  const lg = (id, x1, y1, x2, y2, stops) => {
    const g = defs.append('linearGradient').attr('id', id).attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2);
    stops.forEach(([o, c, a]) => g.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));
  };
  lg('iceBody', 0, 0, 1, 0, [[0, '#a6f6e8', .92], [.14, '#7cffe8', .72], [.45, '#b9fff3', .30], [.78, '#5eeed8', .50], [1, '#27bfae', .85]]);
  lg('iceFade', 0, 0, 1, 0, [[0, '#ffffff', 0], [.5, '#ffffff', .85], [1, '#ffffff', 0]]);
  lg('iceShade', 0, 0, 1, 0, [[0, '#1aa896', 0], [1, '#1aa896', .38]]);
  lg('waterGrad', 0, 0, 0, 1, [[0, '#9fddfc', .22], [1, '#7cc4f2', .06]]);
  lg('waterSide', 0, 0, 0, 1, [[0, '#8ccbf0', .28], [1, '#5ba7d8', .10]]);
  lg('waterTop', 0, 0, 0, 1, [[0, '#d6f2ff', .20], [1, '#9fddfc', .12]]);
  const rg = defs.append('radialGradient').attr('id', 'dropGrad').attr('cx', .35).attr('cy', .3).attr('r', .75);
  [[0, '#ffffff', 1], [.35, '#c8fff6', .9], [1, '#3ecdb9', .95]].forEach(([o, c, a]) =>
    rg.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));

  // ---------- Anordnung: nach Grösse sortiert, in Gruppen ----------
  const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
  const byId = id => G.find(g => g.id === id);
  G.forEach((g, i) => {
    g.seed = hash(i + 3); g.tipOff = 0.3 + 0.4 * hash(i + 1);
    g.drop = { t: hash(i + 7) * 2, state: 'hang', y: 0, vy: 0 };
    g.over = null;                       // id des Zapfens, über den dieser gezogen wurde
  });
  // Ordnen nach … (innerhalb jeder Gruppe, grösster Wert links); Gruppen lassen sich ein- und ausblenden
  const SORTS = {
    area: ['Fläche (km²)', (g, y) => val(g.area, y)],
    vol:  ['Volumen (km³)', (g, y) => g.v0 * val(g.f, y)],
    melt: ['Am schnellsten schmelzend (%)', (g, y) => 1 - val(g.f, y)],
    len:  ['Zungenrückzug (m)', (g, y) => -lenAt(g, y)]
  };
  let sortKey = 'area', manual = false;
  const shown = Object.fromEntries(GROUPS.map(k => [k, true]));
  const isShown = g => shown[g.group];
  const sortedOrder = () => Object.fromEntries(GROUPS.map(k =>
    [k, G.filter(g => g.group === k).sort((a, b) => SORTS[sortKey][1](b, yearTarget) - SORTS[sortKey][1](a, yearTarget)).map(g => g.id)]));
  let order = null;
  const GAP = 0.045 * W, wts = G.map(g => Math.pow(g.area0, 0.3));
  const groupSpan = {};
  function computeWidths() {
    const vis = GROUPS.filter(k => shown[k]), ws = d3.sum(G, (g, i) => isShown(g) ? wts[i] : 0);
    G.forEach((g, i) => { g.w = Math.min(0.2 * W, wts[i] / ws * (W - GAP * (vis.length - 1))); });
  }
  computeWidths();
  function computeX(jump) {
    if (!order) order = sortedOrder();
    let acc = P.l;
    const vis = GROUPS.filter(k => shown[k]);
    const spans = vis.map(k => d3.sum(order[k], id => byId(id).w)), extra = (W - GAP * (vis.length - 1) - d3.sum(spans)) / vis.length;
    GROUPS.forEach(k => { if (!shown[k]) groupSpan[k] = null; });
    vis.forEach((k, gi) => {
      const ids = order[k], span = spans[gi] + extra;
      const free = ids.filter(id => !byId(id).over), used = d3.sum(free, id => byId(id).w);
      const pad = free.length ? (span - used) / free.length : 0;   // Lücke eines weggezogenen Zapfens wird verteilt
      groupSpan[k] = [acc, acc + span];
      let x = acc;
      free.forEach(id => { const g = byId(id); g.cxT = x + pad / 2 + g.w / 2; x += g.w + pad; });
      acc += span + GAP;
    });
    G.forEach(g => { if (g.over) g.cxT = byId(g.over).cxT; if (jump || g.cx == null) g.cx = g.cxT; });
    if (resetBtn) resetBtn.hidden = !(manual || G.some(g => g.over));
    drawGroupLabels();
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
  const fmt = (n, d = 0) => n.toLocaleString('de-CH', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  const pct = x => Math.round(x * 100);
  const P_ = x => pct(x) + '\u00a0%';    // Zahl und % nicht trennen
  const pctS = x => x > 0 && x < 0.01 ? '< 1' : String(pct(x));
  const meltedKm3 = (g, y) => g.v0 * (1 - val(g.f, y));
  const lenAt = (g, y) => { let v = 0; for (const k in g.lengthCum) if (+k <= y) v = g.lengthCum[k]; return v; };
  // geschmolzener Anteil aller eingeblendeten Gletscher (100 % = Summe ihrer grössten Volumen)
  const meltedAll = y => { const s = G.filter(isShown), v = d3.sum(s, g => g.v0); return v ? 1 - d3.sum(s, g => g.v0 * val(g.f, y)) / v : 0; };

  // ---------- Ebenen ----------
  const axisSel = svg.append('g').attr('class', 'axis')
    .selectAll('g').data([[1, '100%'], [0.5, '50%'], [0, '0%']]).join('g')
    .call(g => { g.append('text').attr('x', P.l - 10).attr('text-anchor', 'end').text(d => d[1]); g.append('line').attr('x1', P.l - 6).attr('x2', P.l); });
  const labelG = svg.append('g').attr('class', 'grouplabels');
  const waterG = svg.append('g');
  const rippleG = svg.append('g');
  const ghostG = svg.append('g');
  const icicleG = svg.append('g');
  const markG = svg.append('g');
  const dropG = svg.append('g');

  function drawGroupLabels() {
    labelG.selectAll('g').data(GROUPS.filter(k => shown[k]), k => k).join(e => {
      const g = e.append('g');
      g.append('line').attr('class', 'ceil');
      g.append('text').attr('class', 'gl1');
      g.append('text').attr('class', 'gl2');
      return g;
    }).each(function (k) {
      const [a, b] = groupSpan[k], n = d3.select(this), c = (a + b) / 2;
      n.select('.ceil').attr('x1', a).attr('x2', b).attr('y1', P.t - 1).attr('y2', P.t - 1).style('stroke', GI[k].color);
      n.select('.gl1').attr('x', c).attr('y', P.t - 34).attr('text-anchor', 'middle').style('fill', GI[k].color)
        .text(`${GI[k].label} · ${GI[k].range}`);
      n.select('.gl2').attr('x', c).attr('y', P.t - 14).attr('text-anchor', 'middle')
        .text(`1 Linie = ${fmt(GI[k].unit, 2)} km³ Wasser`);
    });
  }

  // Zeichnung füllt den ganzen Bildschirm: Höhe der viewBox folgt dem Seitenverhältnis des Fensters
  function layout() {
    const r = svg.node().getBoundingClientRect();
    if (!r.width || !r.height) return;
    VB.h = Math.max(420, Math.round(VB.w * r.height / r.width));
    P.b = VB.h - 30; H = P.b - P.t;
    svg.attr('viewBox', `0 0 ${VB.w} ${VB.h}`);
    G.forEach(g => { g.L0 = H * LEN; });
    if (icReady) buildShapes();
    axisSel.select('text').attr('y', d => P.b - d[0] * H + (d[0] === 1 ? 14 : d[0] === 0 ? 0 : 5));
    axisSel.select('line').attr('y1', d => P.b - d[0] * H).attr('y2', d => P.b - d[0] * H);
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
  // je gewähltem Gletscher ein eigener Block (Fokus: 1, Vergleich: 2–3)
  const selB = d3.range(MAX_SEL).map(() => {
    const b = mkBlock('single'); b.a = b.b = (P.l + P.r) / 2;
    b.num = b.g.append('g').attr('class', 'selmark');
    b.num.append('circle').attr('r', 10); b.num.append('text').attr('text-anchor', 'middle').attr('dy', 4.5);
    return b;
  });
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
  function blockLabel(B, big, lines, anchor, inline) {
    const x = anchor === 'end' ? B.b - DX - 12 : B.a + 12;
    const nl = lines.length - (inline ? 1 : 0);
    const hgt = 26 + nl * 17, inside = B.lvl * H > hgt + 16;
    const y0 = inside ? B.surf + 30 : B.surf - DYf() - 12 - nl * 17;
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
    sc.append('path').attr('class', 'ice-body').attr('fill', 'url(#iceBody)');
    sc.append('path').attr('class', 'ice-shade').attr('fill', 'url(#iceShade)');
    sc.append('path').attr('class', 'ice-hi').attr('fill', 'url(#iceFade)');
    e.append('path').attr('class', 'ice-rings');
    return e;
  })
    .attr('class', 'icicle').attr('tabindex', 0).attr('role', 'button')
    .style('--gc', d => GI[d.group].color)
    .attr('aria-label', d => `${d.name} (${GI[d.group].label}). Enter wählt aus, Pfeiltasten verschieben.`)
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

  // ---------- Ziehen: in der eigenen Gruppe weichen die anderen aus (wie in der Version mit "Ordnen nach");
  //            auf einen Zapfen einer anderen Gruppe gezogen, liegen beide übereinander ----------
  const inSpan = (k, x) => groupSpan[k] && x >= groupSpan[k][0] - GAP / 2 && x <= groupSpan[k][1] + GAP / 2;
  function liveReorder(d) {
    const ids = order[d.group].filter(id => id !== d.id);
    const free = ids.filter(id => !byId(id).over);
    const at = free.filter(id => byId(id).cxT < d.cx).length, before = free[at];
    ids.splice(before ? ids.indexOf(before) : ids.length, 0, d.id);
    if (ids.join() !== order[d.group].join()) { order[d.group] = ids; manual = true; computeX(); }
  }
  const dragB = d3.drag().container(svg.node()).clickDistance(5)
    .subject((e, d) => ({ x: d.cx, y: P.t }))
    .on('start', function (e, d) { d.dragging = true; d3.select(this).raise(); tipEl.hidden = true; })
    .on('drag', function (e, d) {
      d.cx = Math.max(P.l, Math.min(P.r, e.x));
      d3.select(this).classed('dragging', true);
      if (inSpan(d.group, d.cx)) {                    // in der eigenen Gruppe: Reihenfolge ändern
        if (d.over) { d.over = null; computeX(); }
        liveReorder(d); ic.classed('target', false);
      } else {
        const t = dropTarget(d);
        ic.classed('target', g => g === t);
      }
    })
    .on('end', function (e, d) {
      d.dragging = false; d3.select(this).classed('dragging', false); ic.classed('target', false);
      if (!inSpan(d.group, d.cx)) {
        const t = dropTarget(d);
        G.forEach(g => { if (g.over === d.id) g.over = null; });     // was auf diesem lag, kommt zurück
        d.over = t ? (t.over || t.id) : null;
      }
      computeX();
    });
  function dropTarget(d) {
    let best = null, bd = Infinity;
    G.forEach(g => {
      if (g === d || g.group === d.group || !isShown(g) || g.over === d.id) return;
      const dist = Math.abs(g.cxT - d.cx);
      if (dist < Math.max(16, g.w * 0.45) && dist < bd) { best = g; bd = dist; }
    });
    return best;
  }
  // Tastatur: Pfeil links/rechts verschiebt den Zapfen in seiner Gruppe
  function moveInOrder(d, dir) {
    const o = order[d.group], i = o.indexOf(d.id), j = Math.max(0, Math.min(o.length - 1, i + dir));
    if (i === j) return;
    o.splice(i, 1); o.splice(j, 0, d.id); manual = true; d.over = null; computeX();
  }
  ic.call(dragB);

  // Form eines Eiszapfens in lokalen Koordinaten (Ursprung = Mitte der Ansatzstelle).
  function iceGeometry(g) {
    const w = g.w, L = g.L0, N = 56, tipX = (g.tipOff - 0.5) * w, ph = g.seed * 9;
    const cxu = u => tipX * Math.pow(u, 1.6);
    const tipW = Math.max(1.8, w * 0.05);
    const half = u => Math.max(tipW, (w / 2) * Math.pow(1 - u, 1.4) * (1 + Math.min(1, u * 6) * (0.09 * Math.sin(u * 13 + ph) + 0.05 * Math.sin(u * 31 + ph * 2))));
    const f1 = n => n.toFixed(1);
    const pts = k => d3.range(N + 1).map(i => { const u = i / N; return [cxu(u) + k * half(u), L * u]; });
    const poly = p => p.map(q => f1(q[0]) + ',' + f1(q[1])).join('L');
    const lft = pts(-1), rgt = pts(1).reverse();
    const body = 'M' + poly(lft) + `Q${f1(tipX)},${f1(L + tipW * 2.2)} ` + f1(rgt[0][0]) + ',' + f1(rgt[0][1]) + 'L' + poly(rgt.slice(1)) + 'Z';
    const band = (a, b, u0, u1) => {
      const m = 30, us = d3.range(m + 1).map(j => u0 + (u1 - u0) * j / m);
      const A = us.map(u => [cxu(u) + half(u) * a, L * u]), B = us.map(u => [cxu(u) + half(u) * b, L * u]).reverse();
      return 'M' + poly(A) + 'L' + poly(B) + 'Z';
    };
    g._half = half; g._cxu = cxu;
    return { body, hi: band(-0.78, -0.36, 0, 0.72), shade: band(0.35, 0.97, 0, 0.92) };
  }
  // Blocklinien: Abstand = feste Eismenge (km³ Wasser je Gruppe). Sie bleiben an ihrem Platz;
  // schmilzt der Zapfen, verschwinden die Linien unterhalb der Spitze. Anzahl Linien = verbleibende Menge.
  function ringPath(g, f) {
    const Ls = g.L0 * f; if (!g._half || Ls < 6) return '';
    const step = g.L0 * GI[g.group].unit / g.v0; let d = '';
    for (let k = 1; k * step < Ls - 1; k++) {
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
      g._ghost = geo.body;
    });
    updateGhosts();
  }
  function updateGhosts() {
    const gs = sel.map(byId);
    ghostG.selectAll('path').data(gs, d => d.id).join('path').attr('class', 'ghost')
      .attr('d', g => g._ghost || '')
      .style('stroke', g => GI[g.group].color).style('fill', g => GI[g.group].color)
      .attr('stroke-dasharray', g => DASH[sel.indexOf(g.id)] || null);
    markG.selectAll('g').data(sel.length > 1 ? gs : [], d => d.id).join(e => {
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
    g.pitch = 330 * Math.pow(2, ([0, 2, 4, 7, 9][idx % 5] + 12 * Math.floor(idx / 5)) / 12);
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
    const now = ac.currentTime; if (now - lastPlink < 0.045) return; lastPlink = now;
    const f0 = g.pitch * (0.98 + Math.random() * 0.04), vol = 0.16 * (0.65 + 0.35 * Math.min(1, size / 6));
    const out = ac.createGain(); out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(vol, now + 0.005);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    [[1, 1], [2.01, 0.22]].forEach(([m, a]) => {
      const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; og.gain.value = a;
      o.frequency.setValueAtTime(f0 * m * 0.78, now);
      o.frequency.exponentialRampToValueAtTime(f0 * m * 1.25, now + 0.08);
      o.connect(og); og.connect(out); o.start(now); o.stop(now + 0.6);
    });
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
    soundBtn.setAttribute('aria-pressed', 'true'); soundBtn.textContent = 'Ton an';
    (document.querySelector('.card') || document.body).appendChild(soundBtn);
  }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; if (soundOn) initAudio();
    soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.textContent = soundOn ? 'Ton an' : 'Ton aus';
  });

  // ---------- Animation ----------
  const ripples = [];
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

    // Wasser: ein Block für alle; jeder gewählte Gletscher (Fokus oder Vergleich) bekommt zusätzlich einen eigenen Block
    const gsel = sel.map(byId), n = gsel.length, GAPB = 22;
    level += (meltedAll(yearF) - level) * ease(1.8);
    totB.lvl = level;
    const bw0 = n === 1 ? 270 : n === 2 ? 220 : 190;
    const iv = gsel.map((g, k) => { const bw = Math.max(g.w + 50, bw0), a = g.cxT - bw / 2 + DX / 2; return { k, a, b: a + bw }; })
      .sort((p, q) => p.a - q.a);
    const shift = (p, a) => { const w = p.b - p.a; p.a = a; p.b = a + w; };
    iv.forEach((p, i) => { const lo = i ? iv[i - 1].b + GAPB : P.l; if (p.a < lo) shift(p, lo); });          // Überlappung nach rechts auflösen
    for (let i = iv.length - 1; i >= 0; i--) { const hi = i < iv.length - 1 ? iv[i + 1].a - GAPB : P.r; if (iv[i].b > hi) shift(iv[i], iv[i].a - (iv[i].b - hi)); }
    // Gesamtblock in die grösste freie Lücke
    const gaps = [];
    let x = P.l;
    iv.forEach(p => { gaps.push([x, p.a - GAPB]); x = p.b + GAPB; });
    gaps.push([x, P.r]);
    const [tA, tB] = gaps.reduce((m, g) => g[1] - g[0] > m[1] - m[0] ? g : m);
    totB.a += (tA - totB.a) * ease(5); totB.b += (tB - totB.b) * ease(5);
    drawBlock(totB, now, 0);
    selB.forEach((B, k) => {
      const g = gsel[k], p = iv.find(q => q.k === k);
      if (g) { B.gid = g.id; B.lvl += ((1 - val(g.f, yearF)) - B.lvl) * ease(1.8); B.g.selectAll('.wl:not(.thin)').style('stroke', GI[g.group].color); }
      else B.gid = null;
      const [a, b] = p ? [p.a, p.b] : [(B.a + B.b) / 2, (B.a + B.b) / 2];
      B.a += (a - B.a) * ease(5); B.b += (b - B.b) * ease(5);
      drawBlock(B, now, 2 + k);
    });

    const yr = Math.round(yearF), totKm3 = d3.sum(G.filter(isShown), h => meltedKm3(h, yearF));
    const shareOf = g => totKm3 > 0 ? meltedKm3(g, yearF) / totKm3 : 0;
    // Anteile der gewählten Gletscher im Gesamtblock nebeneinander markieren (Breite = Anteil am gesamten Schmelzwasser)
    const DY = DYf(), fw = totB.b - DX - totB.a, s0 = totB.surf;
    let xa = totB.a;
    totB.slabG.selectAll('path').data(totB.ok ? gsel : [], g => g.id).join('path').attr('class', 'slab')
      .style('stroke', g => GI[g.group].color).style('fill', g => GI[g.group].color)
      .attr('d', g => { const a = xa, sw = shareOf(g) * fw; xa += sw; return `M${a},${s0}L${a + sw},${s0}L${a + sw},${P.b}L${a},${P.b}ZM${a},${s0}L${a + DX},${s0 - DY}L${a + DX + sw},${s0 - DY}L${a + sw},${s0}`; });
    const totLines = [`seit ${Y0} geschmolzen`];
    if (n === 1) totLines.push(`davon ${pctS(shareOf(gsel[0]))} % aus diesem Gletscher`);
    if (n > 1) totLines.push(`davon ${pctS(d3.sum(gsel, shareOf))} % aus den ${n} gewählten`);
    blockLabel(totB, `${pct(level)} %`, totLines, tA > P.l ? 'start' : 'end', true);
    selB.forEach((B, k) => {
      const g = gsel[k];
      if (!g) { B.label.attr('display', 'none'); return; }
      blockLabel(B, `${pct(B.lvl)} %`, ['geschmolzen', `${fmt(meltedKm3(g, yearF), 2)} km³ Wasser`, `${pctS(shareOf(g))} % vom Total`], 'start');
      B.num.attr('display', n > 1 && B.ok ? null : 'none').attr('transform', `translate(${(B.a + 16).toFixed(1)},${P.b - 16})`);
      B.num.select('circle').style('fill', GI[g.group].color); B.num.select('text').text(k + 1);
    });

    // Zapfen
    ic.attr('display', g => !isShown(g) || val(g.f, yearF) < 0.004 ? 'none' : null)
      .classed('sel', g => sel.includes(g.id)).classed('overlaid', g => !!g.over || G.some(h => h.over === g.id));
    ic.select('.ice-scaled').attr('transform', g => `translate(${g.cx.toFixed(1)},${P.t}) scale(${Math.max(val(g.f, yearF), 0.0001)})`);
    ic.select('.ice-rings').attr('d', g => ringPath(g, val(g.f, yearF)));
    svg.classed('has-sel', sel.length > 0);
    ghostG.selectAll('path').attr('transform', g => `translate(${g.cx.toFixed(1)},${P.t})`);
    markG.selectAll('g').attr('transform', g => `translate(${g.cx.toFixed(1)},${P.t + 16})`);

    // Tropfen: fallen in den Block, der unter der Spitze liegt
    for (const g of G) {
      const f = val(g.f, yearF), s = g.drop, L = g.L0 * f;
      g.tipX = g.cx + f * (g.tipOff - 0.5) * g.w; g.tipY = P.t + L;
      const rate = Math.abs(val(g.ba, yearF));
      g.show = false;
      if (REDUCED || g.dragging || f < 0.01 || rate < 0.05) continue;
      if (!isShown(g)) continue;
      const B = selB.find(b => b.gid === g.id) || totB;
      if (!B.ok || g.tipY > B.surf - 3) continue;
      const period = 6 / Math.max(0.35, rate);
      if (s.state === 'hang') {
        s.t += dt;
        const k = Math.min(1, s.t / (period * 0.8));
        s.r = 1.2 + 4.8 * k * k;
        g.show = true; s.cy = g.tipY + s.r; s.sy = 1;
        if (k >= 1) {
          const XF = B.b - DX, DY = DYf();
          const zlo = Math.max(0, (g.tipX - XF) / DX), zhi = Math.min(1, (g.tipX - B.a) / DX, (B.surf - g.tipY - 10) / DY);
          if (zhi < zlo || g.tipX < B.a || g.tipX > B.b) s.t = 0;
          else { s.z = zlo + Math.random() * (zhi - zlo); s.B = B; s.x = g.tipX; s.state = 'fall'; s.vy = 0; s.y = s.cy; }
        }
      } else {
        s.vy += 650 * dt; s.y += s.vy * dt;
        const land = s.B.surf - DYf() * s.z;
        g.show = true; s.cy = s.y; s.sy = 1 + Math.min(0.9, s.vy / 900);
        if (s.y >= land) {
          ripples.push({ x: s.x, y: land, z: s.z, age: 0 }); plink(g, s.r);
          s.state = 'hang'; s.t = -Math.random() * 0.6;
        }
      }
    }
    dropG.selectAll('ellipse').data(G.filter(g => g.show), g => g.id).join('ellipse')
      .attr('class', 'drop').attr('fill', 'url(#dropGrad)').attr('cx', g => g.drop.state === 'fall' ? g.drop.x : g.tipX).attr('cy', g => g.drop.cy)
      .attr('rx', g => (g.drop.r || 4) * (g.drop.state === 'fall' ? 1 - 0.2 * g.drop.z : 1))
      .attr('ry', g => (g.drop.r || 4) * g.drop.sy * (g.drop.state === 'fall' ? 1 - 0.2 * g.drop.z : 1));

    for (const r of ripples) r.age += dt;
    while (ripples.length && ripples[0].age > 1.8) ripples.shift();
    rippleG.selectAll('ellipse').data(ripples).join('ellipse').attr('class', 'ripple')
      .attr('cx', r => r.x).attr('cy', r => r.y).attr('rx', r => (4 + r.age * 22) * (1 - 0.25 * r.z)).attr('ry', r => (1 + r.age * 4) * (1 - 0.25 * r.z))
      .attr('opacity', r => 1 - r.age / 1.8);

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
  toolbar.innerHTML = `<label class="ctl">Ordnen nach <select id="sortBy">${Object.entries(SORTS).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
    <div class="gchips" role="group" aria-label="Grössengruppen ein- und ausblenden">${GROUPS.map(k =>
      `<button type="button" class="gchip" data-g="${k}" aria-pressed="true" style="--c:${GI[k].color}"><i></i>${GI[k].label} <small>${GI[k].range}</small></button>`).join('')}</div>
    <button type="button" class="btn" id="resetOrder" hidden>Anordnung zurücksetzen</button>`;
  const resetBtn = document.getElementById('resetOrder');
  resetBtn.addEventListener('click', resort);
  document.getElementById('sortBy').addEventListener('change', e => { sortKey = e.target.value; resort(); });
  toolbar.querySelectorAll('.gchip').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.g;
    if (shown[k] && GROUPS.filter(q => shown[q]).length === 1) return;   // mindestens eine Gruppe bleibt
    shown[k] = !shown[k]; btn.setAttribute('aria-pressed', shown[k]);
    G.forEach(g => { if (g.over && (!isShown(g) || !isShown(byId(g.over)))) g.over = null; });
    sel = sel.filter(id => isShown(byId(id)));
    computeWidths(); buildShapes(); computeX(); afterSelect();
  }));

  // ---------- Zeitstrahl ----------
  const yearEl = document.getElementById('year'), bubble = document.getElementById('yearBubble');
  const trackEl = document.querySelector('.track'), obsMark = document.getElementById('obsMark');
  const endStart = document.querySelector('.end.start'), endFinish = document.querySelector('.end.finish');
  const THUMB = 28;
  yearEl.min = Y0; yearEl.max = Ymax();
  if (endStart) endStart.textContent = Y0;

  const projCtl = ensure('projCtl', () => { const d = document.createElement('div'); d.className = 'projctl'; trackEl.appendChild(d); return d; });
  projCtl.innerHTML = `<span class="lbl">Projektion bis ${Y1}:</span>` +
    Object.keys(SC).map(k => `<button type="button" class="opt" data-s="${k}" aria-pressed="false"><b>${SC[k].label}</b> · ${SC[k].rcp}</button>`).join('') +
    '<button type="button" class="opt off" id="projOff">– ausblenden</button>';
  projCtl.querySelectorAll('.opt[data-s]').forEach(btn => btn.addEventListener('click', () => {
    if (!projOn) setProjection(true, btn.dataset.s); else setScenario(btn.dataset.s);
  }));
  projCtl.querySelector('#projOff').addEventListener('click', () => setProjection(false));

  function placeLabels() {
    const w = yearEl.clientWidth, span = Ymax() - Y0, x = p => THUMB / 2 + p * (w - THUMB);
    bubble.style.left = x((yearTarget - Y0) / span) + 'px';
    obsMark.style.left = x((YO - Y0) / span) + 'px';
    trackEl.style.setProperty('--obs', projOn ? x((YO - Y0) / span) + 'px' : '100%');
  }
  function setYear(y) {
    yearTarget = Math.max(Y0, Math.min(Ymax(), Math.round(y))); yearEl.value = yearTarget;
    bubble.innerHTML = yearTarget + (yearTarget > YO ? `<small>Projektion · ${SC[scen].rcp}</small>` : '');
    placeLabels(); updatePanel();
    // solange nicht von Hand verschoben wurde, folgt die Reihenfolge dem gewählten Jahr
    if (order && !manual && !G.some(g => g.over)) { const o = sortedOrder(); if (GROUPS.some(k => o[k].join() !== order[k].join())) { order = o; computeX(); } }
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
  stageEl.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    e.preventDefault(); setPlaying(false);
    wheelAcc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const steps = Math.trunc(wheelAcc / 40);
    if (steps) { wheelAcc -= steps * 40; stepYear(steps); }
  }, { passive: false });

  const playBtn = document.getElementById('play'), playIcon = document.getElementById('playIcon');
  function setPlaying(on) {
    playing = on; lastStep = performance.now();
    playIcon.setAttribute('d', on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z');
    playBtn.setAttribute('aria-label', on ? 'Zeitraffer anhalten' : 'Zeitraffer abspielen');
  }
  playBtn.addEventListener('click', () => { if (!playing && yearTarget >= Ymax()) setYear(Y0); setPlaying(!playing); });

  // ---------- Seitenleiste ein-/ausklappen ----------
  const ptoggle = ensure('ptoggle', () => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ptoggle';
    b.setAttribute('aria-controls', 'panel'); b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-label', 'Seitenleiste schliessen');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    card.appendChild(b); return b;
  });
  ptoggle.addEventListener('click', () => {
    const closed = card.classList.toggle('closed');
    ptoggle.setAttribute('aria-expanded', !closed);
    ptoggle.setAttribute('aria-label', closed ? 'Seitenleiste öffnen' : 'Seitenleiste schliessen');
  });

  // ---------- Kopfzeile: Titel und Kurzinfo über der Grafik ----------
  const intro = ensure('intro', () => {
    const h = document.createElement('header'); h.className = 'intro';
    stageEl.insertBefore(h, stageEl.firstChild); return h;
  });
  function renderIntro() {
    intro.innerHTML = `<h1>Schweizer Gletscher schmelzen</h1>
      <p>Jeder Zapfen ist ein Gletscher, voll bei seinem grössten Volumen seit ${Y0}. Jede Linie ist eine feste Menge Eis, das Becken sammelt das Schmelzwasser.
      Klicke bis zu drei Zapfen an, um sie zu vergleichen, oder ziehe sie seitwärts.</p>
      <p class="src">Daten: GLAMOS 2025, vor Messbeginn rekonstruiert${projOn ? ` · Projektion ${SC[scen].label} (${SC[scen].rcp}): vereinfachtes Modell nach Huss &amp; Hock (2015), keine Prognose` : ''}</p>`;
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
    ptoggle.setAttribute('aria-label', open ? 'Seitenleiste schliessen' : 'Seitenleiste öffnen');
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
        <button class="close" type="button" id="closeBtn">Zurück</button>
        <h2>${g.name}</h2>
        <p>${chip(g)}</p>
        <svg class="spark" id="spark" viewBox="0 0 260 96" role="img" aria-label="Verlauf des verbleibenden Eisvolumens"></svg>
        <p class="small"><i class="ghost-key" style="--gc:${GI[g.group].color}"></i>Umriss = grösster Zustand${projOn ? ` · gestrichelt ${SC[scen].rcp}, blass ${SC[scen === 'rcp85' ? 'rcp26' : 'rcp85'].rcp}` : ''}</p>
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
      if (os > Y0) s.append('text').attr('x', sx(os) + 4).attr('y', 74).text(`Messung ab ${os}`);
      s.append('text').attr('x', 4).attr('y', 92).text(Y0);
      s.append('text').attr('x', 256).attr('y', 92).attr('text-anchor', 'end').text(Ym);
      s.append('text').attr('x', 256).attr('y', 11).attr('text-anchor', 'end').text('100 % = grösstes Volumen');
      s.append('circle').attr('id', 'sparkDot').attr('r', 6).style('fill', GI[g.group].color);
      s.node()._sx = sx; s.node()._sy = sy;
      return;
    }
    // ----- Vergleich (2–3) -----
    const gs = sel.map(byId);
    panel.html(`
      <button class="close top" type="button" id="closeBtn">Zurück</button>
      <h2 class="cmpnames">${gs.map((g, k) => `<span class="cn"><i class="num" style="--gc:${GI[g.group].color}">${k + 1}</i>${g.name} ${chip(g)}</span>`).join('')}</h2>
      <p class="lead" id="cmpLead"></p>
      <button type="button" class="btn stackbtn" id="stackBtn" aria-pressed="false">Übereinanderlegen</button>
      <h3>Verbleibendes Eis (100 % = grösstes Volumen)</h3>
      <svg class="spark" id="spark1" viewBox="0 0 260 96" role="img" aria-label="Verbleibendes Eis der gewählten Gletscher"></svg>
      <h3>Mögliche Gründe (aus Fläche und Höhenlage)</h3>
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
    if (F.area0 < 0.8 * S.area0) out.push(`kleinere Fläche (${fmt(F.area0, 1)} statt ${fmt(S.area0, 1)} km²)`);
    if (F.elev.hmax < S.elev.hmax - 150) out.push(`weniger Höhenmeter: höchster Punkt bei ${fmt(F.elev.hmax)} statt ${fmt(S.elev.hmax)} m`);
    if (F.elev.hmin < S.elev.hmin - 150) out.push(`tiefer endende Zunge (${fmt(F.elev.hmin)} statt ${fmt(S.elev.hmin)} m)`);
    if (F.elev.ela > S.elev.ela + 80) out.push(`höher liegende Gleichgewichtslinie (${fmt(F.elev.ela)} statt ${fmt(S.elev.ela)} m): weniger Fläche mit Schneezuwachs`);
    if (!out.length) out.push('keine deutlichen Unterschiede bei Fläche und Höhenlage');
    return out;
  }

  function updatePanel() {
    const y = yearTarget, i = y - Y0;
    const proj = y > YO ? badge(`Projektion · ${SC[scen].rcp}`) : '';
    if (sel.length === 0) return;      // Übersicht: Zahlen stehen in der Grafik
    if (sel.length === 1) {
      const g = byId(sel[0]), f = g.f[i], os = obsStart(g), sp = document.getElementById('spark');
      if (!sp) return;
      d3.select('#sparkDot').attr('cx', sp._sx(y)).attr('cy', sp._sy(f));
      const lr = -lenAt(g, y), hasLen = Object.keys(g.lengthCum).length > 0;
      document.getElementById('facts').innerHTML = `
        <div><dt>Fläche</dt><dd>${fmt(g.area0, 1)} → ${fmt(g.area[i], 1)} km²${proj ? ' ' + proj : ''}</dd></div>
        ${hasLen ? `<div><dt>Zunge seit ${Y0}</dt><dd>${fmt(Math.max(0, lr))} m kürzer</dd></div>` : ''}
        <div><dt>Gemessen</dt><dd>seit ${os}${y < os ? ' ' + badge('rekonstruiert') : ''}</dd></div>` +
        (projOn ? `<div><dt>Eis ${Y1}</dt><dd>${SC.rcp26.rcp}: ${pct(g.proj.rcp26.f.at(-1))} % · ${SC.rcp85.rcp}: ${pct(g.proj.rcp85.f.at(-1))} %</dd></div>` : '');
      return;
    }
    // ----- Vergleich -----
    const gs = sel.map(byId); if (!document.getElementById('cmpLead')) return;
    const lost = gs.map(g => 1 - g.f[i]);
    const ord = gs.map((g, k) => [g, lost[k]]).sort((a, b) => b[1] - a[1]);
    const [F, lF] = ord[0], [S, lS] = ord.at(-1);
    let lead;
    if (lS < 0.03) lead = `Bis ${y} hat mindestens einer kaum Eis verloren. Schiebe den Zeitstrahl weiter.`;
    else {
      const r = (lF / lS - 1) * 100;
      lead = r < 5 ? `Bis ${y} verlieren alle etwa gleich schnell Eis.`
        : `Bis ${y} hat <b>${F.name}</b> ${P_(lF)} verloren, ${fmt(r)}\u00a0% mehr als <b>${S.name}</b> (${P_(lS)}).`;
      if (gs.length === 3 && r >= 5) lead += ` <b>${ord[1][0].name}</b> liegt mit ${P_(ord[1][1])} dazwischen.`;
    }
    document.getElementById('cmpLead').innerHTML = lead + (proj ? ' ' + proj : '');
    const s1 = document.getElementById('spark1');
    d3.select(s1).selectAll('.dot').each(function (_, k) { d3.select(this).attr('cx', s1._sx(y)).attr('cy', s1._sy(gs[k].f[i])); });
    document.getElementById('cmpWhy').innerHTML = (lS < 0.03 ? ['noch zu wenig Verlust für einen Vergleich'] : whyList(F, S).slice(0, 2)).map(t => `<li>${t}</li>`).join('');
    document.getElementById('cmpRec').textContent = gs.filter(g => y < obsStart(g)).map(g => `${g.name} vor ${obsStart(g)} rekonstruiert.`).join(' ');
  }

  // ---------- Start ----------
  applyScenario(scen);
  layout();
  computeX(true);
  setProjection(false);
  setPanelOpen(false);
  const q = new URLSearchParams(location.search);       // z. B. ?year=2050&glacier=B36-26,B43-03
  if (SC[q.get('scenario')]) applyScenario(q.get('scenario'));
  if (+q.get('year') > YO) setProjection(true, scen);
  if (q.get('year')) { setYear(+q.get('year')); yearF = yearTarget; level = meltedAll(yearF); }
  if (q.get('glacier')) { sel = q.get('glacier').split(',').filter(id => byId(id)).slice(0, MAX_SEL); afterSelect(); }
  if (q.get('over')) { const [a, b] = q.get('over').split(':'); if (byId(a) && byId(b)) { byId(a).over = b; computeX(true); } }
  requestAnimationFrame(frame);
})();
