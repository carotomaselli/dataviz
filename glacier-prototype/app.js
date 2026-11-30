/* Schweizer Gletscher als tropfende Eiszapfen – d3.js
   Daten: data.js (erzeugt von build_data.py aus GLAMOS-CSVs) */
(() => {
  const D = window.GLACIER_DATA;
  const G = D.glaciers, Y0 = D.y0, Y1 = D.y1, YO = D.yObsEnd;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Geometrie (viewBox-Einheiten) ----------
  const VB = { w: 1200, h: 650 };
  const P = { l: 84, r: 1164, t: 24, b: 600 };
  const W = P.r - P.l; let H = P.b - P.t;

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
  lg('waterGrad', 0, 0, 0, 1, [[0, '#9fddfc', .22], [1, '#7cc4f2', .06]]);   // Vorderseite (durchsichtig)
  lg('waterSide', 0, 0, 0, 1, [[0, '#8ccbf0', .28], [1, '#5ba7d8', .10]]);    // rechte Seite (durchsichtig)
  lg('waterTop', 0, 0, 0, 1, [[0, '#d6f2ff', .20], [1, '#9fddfc', .12]]);     // Oberfläche (durchsichtig)
  const rg = defs.append('radialGradient').attr('id', 'dropGrad').attr('cx', .35).attr('cy', .3).attr('r', .75);
  [[0, '#ffffff', 1], [.35, '#c8fff6', .9], [1, '#3ecdb9', .95]].forEach(([o, c, a]) =>
    rg.append('stop').attr('offset', o).attr('stop-color', c).attr('stop-opacity', a));

  // Zapfen nebeneinander, Breite ~ Fläche, Länge ~ Volumen (Wurzel-gedämpft)
  const wts = G.map(g => Math.pow(g.area0, 0.3));
  const wsum = d3.sum(wts), vmax = d3.max(G, g => g.v0);
  let acc = P.l;
  const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
  G.forEach((g, i) => {
    g.x0 = acc; g.w = wts[i] / wsum * W; acc += g.w; g.cx = g.x0 + g.w / 2; g.seed = hash(i + 3);
    g.tipOff = 0.28 + 0.44 * hash(i + 1);
    g.L0 = H * (0.42 + 0.5 * Math.pow(g.v0 / vmax, 0.2));
    g.drop = { t: hash(i + 7) * 2, state: 'hang', y: 0, vy: 0, hang: 2.5 };
  });

  // ---------- Zustand ----------
  let yearTarget = Y0, yearF = Y0, level = 0, selected = null, playing = false, lastStep = 0;
  const val = (arr, y) => {
    const c = Math.min(Math.max(y, Y0), Y1) - Y0, i = Math.floor(c), j = Math.min(i + 1, arr.length - 1);
    return arr[i] + (arr[j] - arr[i]) * (c - i);
  };
  const fmt = (n, d = 0) => n.toLocaleString('de-CH', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  const pct = x => Math.round(x * 100);

  // ---------- Zeichnen ----------
  const axisSel = svg.append('g').attr('class', 'axis')
    .selectAll('g').data([[1, '100%'], [0.5, '50%'], [0, '0%']]).join('g')
    .call(g => {
      g.append('text').attr('x', P.l - 10).attr('text-anchor', 'end').text(d => d[1]);
      g.append('line').attr('x1', P.l - 6).attr('x2', P.l).attr('stroke', '#111');
    });

  // Zeichnung füllt den ganzen Bildschirm: Höhe der viewBox folgt dem Seitenverhältnis des Fensters
  function layout() {
    const r = svg.node().getBoundingClientRect();
    if (!r.width || !r.height) return;
    VB.h = Math.max(380, Math.round(VB.w * r.height / r.width));
    P.b = VB.h - 36; H = P.b - P.t;
    svg.attr('viewBox', `0 0 ${VB.w} ${VB.h}`);
    G.forEach(g => { g.L0 = H * (0.42 + 0.5 * Math.pow(g.v0 / vmax, 0.2)); });
    if (icReady) buildShapes();
    axisSel.select('text').attr('y', d => P.b - d[0] * H + (d[0] === 1 ? 14 : d[0] === 0 ? 0 : 5));
    axisSel.select('line').attr('y1', d => P.b - d[0] * H).attr('y2', d => P.b - d[0] * H);
  }
  new ResizeObserver(layout).observe(svg.node());

  const waterG = svg.append('g');
  // Wasser linienhaft: transparente Flächen + Konturlinien (keine Seitenfläche)
  const wFront = waterG.append('path').attr('fill', 'url(#waterGrad)');
  const wSide = waterG.append('path').attr('fill', 'url(#waterSide)').attr('stroke-width', 1.5).attr('stroke-linejoin', 'round').style('stroke', 'var(--ink)');
  const wTop = waterG.append('path').attr('fill', 'url(#waterTop)').attr('stroke-width', 1.5).attr('stroke-linejoin', 'round').style('stroke', 'var(--ink)');
  const wFrame = waterG.append('path').attr('fill', 'none').attr('stroke-width', 1.5).attr('stroke-linejoin', 'round').style('stroke', 'var(--ink)');
  const wLines = waterG.append('path').attr('fill', 'none').attr('stroke-width', 1.2).attr('stroke-opacity', .7).style('stroke', 'var(--ink)');
  const waterLabel = svg.append('text').attr('class', 'waterlabel').style('fill', 'var(--ink)').attr('text-anchor', 'end').attr('x', P.r - 12);
  const rippleG = svg.append('g');
  const icicleG = svg.append('g');
  const dropG = svg.append('g');

  let icReady = false;
  const ic = icicleG.selectAll('g').data(G, d => d.id).join(enter => {
    const e = enter.append('g');
    const sc = e.append('g').attr('class', 'ice-scaled');
    sc.append('path').attr('class', 'ice-body').attr('fill', 'url(#iceBody)');
    sc.append('path').attr('class', 'ice-shade').attr('fill', 'url(#iceShade)');
    sc.append('path').attr('class', 'ice-hi').attr('fill', 'url(#iceFade)');
    e.append('path').attr('class', 'ice-rings');   // Blocklinien: feste Höhen, werden nicht skaliert
    return e;
  })
    .attr('class', 'icicle').attr('tabindex', 0).attr('role', 'button')
    .attr('aria-label', d => `${d.name} auswählen`)
    .on('click', (e, d) => { e.stopPropagation(); select(selected === d.id ? null : d.id); })
    .on('keydown', (e, d) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(selected === d.id ? null : d.id); } })
    .on('pointerenter', (e, d) => showTip(e, d))
    .on('pointermove', (e, d) => showTip(e, d))
    .on('pointerleave', () => document.getElementById('tip').hidden = true)
    .on('focus', (e, d) => showTip(null, d))
    .on('blur', () => document.getElementById('tip').hidden = true);
  icReady = true;

  svg.on('click', () => select(null));
  addEventListener('keydown', e => { if (e.key === 'Escape') select(null); });

  const stageEl = document.querySelector('.stage'), tipEl = document.getElementById('tip');
  function showTip(e, d) {
    tipEl.hidden = false; tipEl.textContent = d.name;
    const r = stageEl.getBoundingClientRect(), sr = svg.node().getBoundingClientRect(), k = sr.width / VB.w;
    if (e) { tipEl.style.left = (e.clientX - r.left) + 'px'; tipEl.style.top = (e.clientY - r.top) + 'px'; }
    else { tipEl.style.left = (sr.left - r.left + (d.x0 + d.w * d.tipOff) * k) + 'px'; tipEl.style.top = (sr.top - r.top + (P.t + 40) * k) + 'px'; }
  }

  // Form eines Eiszapfens in lokalen Koordinaten (Ursprung = Mitte der Ansatzstelle).
  // Beim Schmelzen wird die ganze Gruppe gleichmässig skaliert – nichts verzerrt sich.
  function iceGeometry(g) {
    const w = g.w, L = g.L0, N = 56, tipX = (g.tipOff - 0.5) * w, ph = g.seed * 9;
    const cxu = u => tipX * Math.pow(u, 1.6);
    const tipW = Math.max(1.8, w * 0.05);   // Mindestbreite der Spitze
    const half = u => Math.max(tipW, (w / 2) * Math.pow(1 - u, 1.4) * (1 + Math.min(1, u * 6) * (0.09 * Math.sin(u * 13 + ph) + 0.05 * Math.sin(u * 31 + ph * 2))));
    const f1 = n => n.toFixed(1);
    const pts = k => d3.range(N + 1).map(i => { const u = i / N; return [cxu(u) + k * half(u), L * u]; });
    const poly = p => p.map(q => f1(q[0]) + ',' + f1(q[1])).join('L');
    const lft = pts(-1), rgt = pts(1).reverse();   // rgt beginnt an der Spitze
    const body = 'M' + poly(lft) + `Q${f1(tipX)},${f1(L + tipW * 2.2)} ` + f1(rgt[0][0]) + ',' + f1(rgt[0][1]) + 'L' + poly(rgt.slice(1)) + 'Z';
    const band = (a, b, u0, u1) => {
      const m = 30, us = d3.range(m + 1).map(j => u0 + (u1 - u0) * j / m);
      const A = us.map(u => [cxu(u) + half(u) * a, L * u]), B = us.map(u => [cxu(u) + half(u) * b, L * u]).reverse();
      return 'M' + poly(A) + 'L' + poly(B) + 'Z';
    };
    g._half = half; g._cxu = cxu;
    return { body, hi: band(-0.78, -0.36, 0, 0.72), shade: band(0.35, 0.97, 0, 0.92) };
  }
  // Horizontale Linien in festen Abständen (alle 10 % der Achse, von oben).
  // Sie bleiben an ihrem Platz; schmilzt der Zapfen, verschwinden die Linien unterhalb der Spitze.
  function ringPath(g, f) {
    const Ls = g.L0 * f; if (!g._half || Ls < 8) return '';
    const step = H * 0.1; let d = '';
    for (let k = 1; k * step < Ls * 0.94; k++) {
      const y = k * step, u = y / Ls, h = f * g._half(u), xc = g.cx + f * g._cxu(u);
      if (h < 3) continue;
      d += `M${(xc - h * 0.96).toFixed(1)},${(P.t + y).toFixed(1)}Q${xc.toFixed(1)},${(P.t + y + h * 0.5).toFixed(1)} ${(xc + h * 0.96).toFixed(1)},${(P.t + y).toFixed(1)}`;
    }
    return d;
  }
  function buildShapes() {
    ic.each(function (g) {
      const geo = iceGeometry(g), sel = d3.select(this);
      sel.select('.ice-body').attr('d', geo.body);
      sel.select('.ice-shade').attr('d', geo.shade);
      sel.select('.ice-hi').attr('d', geo.hi);
    });
  }

  // ---------- Ton: ein Tropfen = ein Klang (Web Audio, synthetisch, keine Audiodatei nötig) ----------
  // Grosse Gletscher klingen tiefer, kleine höher (Pentatonik, damit alles harmonisch bleibt).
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
    // Hall: erzeugte Impulsantwort (abklingendes Rauschen), macht den Klang "ambient"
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
      o.frequency.setValueAtTime(f0 * m * 0.78, now);                       // Wassertropfen: Tonhöhe steigt schnell
      o.frequency.exponentialRampToValueAtTime(f0 * m * 1.25, now + 0.08);
      o.connect(og); og.connect(out); o.start(now); o.stop(now + 0.6);
    });
    let node = out;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = ((g.cx - P.l) / W) * 1.6 - 0.8; out.connect(p); node = p; }
    node.connect(master);
    const send = ac.createGain(); send.gain.value = 0.9; node.connect(send); send.connect(verb);
  }
  // Browser erlauben Ton erst nach einer Benutzeraktion
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { if (soundOn) initAudio(); }, { passive: true }));
  let soundBtn = document.getElementById('sound');
  if (!soundBtn) {   // Button selbst anlegen, falls er in der index.html fehlt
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

    if (playing && now - lastStep > 420) {
      lastStep = now;
      if (yearTarget >= Y1) setPlaying(false); else setYear(yearTarget + 1);
    }
    yearF += (yearTarget - yearF) * (REDUCED ? 1 : 1 - Math.exp(-dt * 3));
    if (Math.abs(yearTarget - yearF) < 0.002) yearF = yearTarget;

    level += (val(D.melted, yearF) - level) * (REDUCED ? 1 : 1 - Math.exp(-dt * 1.8));
    const surf = P.b - level * H;

    // Wasser als 3D-Fläche (schräge Projektion, Tiefe = z): transparente Vorderseite und Oberfläche mit Konturlinien
    const DX = 0.105 * W, DY = Math.min(0.06 * H, 44), XF = P.r - DX;
    const wy = (x, z) => REDUCED ? 0 : 2.2 * Math.sin(x * 0.021 + now * 0.0009 + z * 3) + 1.3 * Math.sin(x * 0.05 - now * 0.0013 + z * 5);
    const wet = level > 0.003;
    waterG.attr('display', wet ? null : 'none');
    if (wet) {
      const fr = [], bk = [];
      for (let x = P.l; x < XF; x += 18) fr.push([x, surf + wy(x, 0)]);
      fr.push([XF, surf + wy(XF, 0)]);
      for (let x = P.r; x > P.l + DX; x -= 18) bk.push([x, surf - DY + wy(x, 1)]);
      bk.push([P.l + DX, surf - DY + wy(P.l + DX, 1)]);
      const pp = arr => arr.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
      wFront.attr('d', `M${pp(fr)}L${XF},${P.b}L${P.l},${P.b}Z`);
      wFrame.attr('d', `M${P.l},${fr[0][1].toFixed(1)}L${P.l},${P.b}L${XF},${P.b}L${XF},${fr[fr.length - 1][1].toFixed(1)}`);
      wSide.attr('d', `M${XF},${fr[fr.length - 1][1].toFixed(1)}L${P.r},${bk[0][1].toFixed(1)}L${P.r},${P.b - DY}L${XF},${P.b}Z`);
      wTop.attr('d', `M${pp(fr)}L${pp(bk)}Z`);
      let wl = '';
      [0.3, 0.55, 0.8].forEach(z => {
        const pts = []; for (let x = P.l + DX * z + 10; x < XF + DX * z - 10; x += 18) pts.push([x, surf - DY * z + wy(x, z)]);
        wl += 'M' + pp(pts);
      });
      wLines.attr('d', wl);
    }
    const inside = level * H > 40;
    waterLabel.attr('x', XF - 12).attr('y', inside ? surf + 26 : surf - DY - 10).text(level > 0.004 ? `${pct(level)} % geschmolzen` : '');

    // Zapfen + Tropfen
    ic.select('.ice-scaled').attr('transform', g => `translate(${g.cx},${P.t}) scale(${Math.max(val(g.f, yearF), 0.0001)})`);
    ic.select('.ice-rings').attr('d', g => ringPath(g, val(g.f, yearF)));
    ic.attr('display', g => val(g.f, yearF) < 0.004 ? 'none' : null)
      .classed('sel', g => g.id === selected);
    svg.classed('has-sel', selected !== null);

    for (const g of G) {
      const f = val(g.f, yearF), s = g.drop, L = g.L0 * f;
      g.tipX = g.cx + f * (g.tipOff - 0.5) * g.w; g.tipY = P.t + L;
      const rate = Math.abs(val(g.ba, yearF));
      g.show = false;
      if (REDUCED || f < 0.01 || rate < 0.05 || g.tipY > surf - 3) continue;
      const period = 6 / Math.max(0.35, rate);
      if (s.state === 'hang') {
        s.t += dt;
        const k = Math.min(1, s.t / (period * 0.8));
        s.r = 1.2 + 4.8 * k * k;
        g.show = true; s.cy = g.tipY + s.r; s.sy = 1;
        if (k >= 1) {
          // Landeplatz auf der 3D-Fläche wählen (Tiefe z), nur dort, wo wirklich Wasser unter der Spitze liegt
          const zlo = Math.max(0, (g.tipX - XF) / DX), zhi = Math.min(1, (g.tipX - P.l) / DX, (surf - g.tipY - 10) / DY);
          if (zhi < zlo) s.t = 0;
          else { s.z = zlo + Math.random() * (zhi - zlo); s.land = surf - DY * s.z; s.x = g.tipX; s.state = 'fall'; s.vy = 0; s.y = s.cy; }
        }
      } else {
        s.vy += 650 * dt; s.y += s.vy * dt;
        g.show = true; s.cy = s.y; s.sy = 1 + Math.min(0.9, s.vy / 900);
        if (s.y >= s.land) {
          ripples.push({ x: s.x, y: s.land, z: s.z, age: 0 }); plink(g, s.r);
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
      .style('fill', 'rgba(255,255,255,.22)')
      .attr('cx', r => r.x).attr('cy', r => r.y).attr('rx', r => (4 + r.age * 22) * (1 - 0.25 * r.z)).attr('ry', r => (1 + r.age * 4) * (1 - 0.25 * r.z))
      .attr('opacity', r => 1 - r.age / 1.8);

    requestAnimationFrame(frame);
  }

  // ---------- Zeitstrahl ----------
  const yearEl = document.getElementById('year'), bubble = document.getElementById('yearBubble');
  const trackEl = document.querySelector('.track'), obsMark = document.getElementById('obsMark');
  const THUMB = 28;
  function placeLabels() {
    const w = yearEl.clientWidth, x = p => THUMB / 2 + p * (w - THUMB);
    bubble.style.left = x((yearTarget - Y0) / (Y1 - Y0)) + 'px';
    obsMark.style.left = x((YO - Y0) / (Y1 - Y0)) + 'px';
    trackEl.style.setProperty('--obs', x((YO - Y0) / (Y1 - Y0)) + 'px');
  }
  function setYear(y) {
    yearTarget = Math.max(Y0, Math.min(Y1, y)); yearEl.value = yearTarget;
    bubble.innerHTML = yearTarget + (yearTarget > YO ? '<small>Projektion</small>' : '');
    placeLabels(); updatePanel();
  }
  yearEl.addEventListener('input', () => { setPlaying(false); setYear(+yearEl.value); });
  yearEl.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setPlaying(false); setYear(yearTarget + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setPlaying(false); setYear(yearTarget - 1); }
  });
  addEventListener('resize', placeLabels);

  const playBtn = document.getElementById('play'), playIcon = document.getElementById('playIcon');
  function setPlaying(on) {
    playing = on; lastStep = performance.now();
    playIcon.setAttribute('d', on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z');
    playBtn.setAttribute('aria-label', on ? 'Zeitraffer anhalten' : 'Zeitraffer abspielen');
  }
  playBtn.addEventListener('click', () => {
    if (!playing && yearTarget >= Y1) setYear(Y0);
    setPlaying(!playing);
  });

  // ---------- Seitenspalte: Übersicht (01) / Gletscher gewählt (02) ----------
  const panel = d3.select('#panel');
  function select(id) {
    selected = id; tipEl.hidden = true;
    buildPanel(); updatePanel();
  }

  function buildPanel() {
    panel.html('');
    if (!selected) {
      panel.html(`
        <h1>Schweizer Gletscher schmelzen</h1>
        <div class="big" id="ovBig">0 %</div>
        <p class="lead" id="ovLead"></p>
        <p class="small">Wähle einen Eiszapfen, um einen Gletscher genauer anzusehen.</p>
        <div class="legend">
          <span><i class="i-ice"></i>Gletscher (Länge = verbleibendes Eis)</span>
          <span><i class="i-water"></i>Schmelzwasser (Anteil am Eis von 2000)</span>
          <span><i class="i-proj"></i>Zeitstrahl gestrichelt: Projektion</span>
        </div>
        <p class="small">${G.length} Gletscher mit langen Messreihen. Quelle: ${D.source}. Ab 2026 wird der mittlere Trend von 2011–2025 fortgeschrieben, das ist keine Prognose.</p>`);
      return;
    }
    const g = G.find(x => x.id === selected);
    panel.html(`
      <button class="close" type="button" id="closeBtn">Zurück</button>
      <h2>${g.name}</h2>
      <div class="big" id="gBig">0 %</div>
      <p class="lead" id="gLead"></p>
      <svg class="spark" id="spark" viewBox="0 0 260 96" role="img" aria-label="Verlauf des verbleibenden Eisvolumens"></svg>
      <dl id="facts"></dl>`);
    document.getElementById('closeBtn').addEventListener('click', () => select(null));
    // Sparkline
    const sx = d3.scaleLinear([Y0, Y1], [4, 256]), sy = d3.scaleLinear([0, 1], [78, 6]);
    const s = d3.select('#spark');
    s.append('line').attr('x1', sx(YO)).attr('x2', sx(YO)).attr('y1', 4).attr('y2', 78).attr('stroke', '#bbb');
    s.append('line').attr('x1', 4).attr('x2', 256).attr('y1', 78).attr('y2', 78).attr('stroke', '#111');
    const line = d3.line().x((d, i) => sx(Y0 + i)).y(d => sy(d));
    s.append('path').attr('d', line(g.f.slice(0, YO - Y0 + 1))).attr('fill', 'none').attr('stroke', '#111').attr('stroke-width', 2);
    s.append('path').attr('d', d3.line().x((d, i) => sx(YO + i)).y(d => sy(d))(g.f.slice(YO - Y0)))
      .attr('fill', 'none').attr('stroke', '#111').attr('stroke-width', 2).attr('stroke-dasharray', '4 3');
    s.append('text').attr('x', 4).attr('y', 92).text('2000');
    s.append('text').attr('x', 256).attr('y', 92).attr('text-anchor', 'end').text('2100');
    s.append('text').attr('x', 256).attr('y', 14).attr('text-anchor', 'end').text('100 % = Eis von 2000');
    s.append('circle').attr('id', 'sparkDot').attr('r', 6).attr('fill', '#dd36fa');
    s.node()._sx = sx; s.node()._sy = sy;
  }

  function updatePanel() {
    const y = yearTarget, i = y - Y0;
    if (!selected) {
      const el = document.getElementById('ovBig'); if (!el) return;
      el.textContent = pct(D.melted[i]) + ' %';
      document.getElementById('ovLead').innerHTML =
        `des Eises dieser Gletscher ist bis ${y} geschmolzen${y > YO ? ' <span class="badge">Projektion</span>' : ''}.`;
      return;
    }
    const g = G.find(x => x.id === selected), f = g.f[i];
    document.getElementById('gBig').textContent = pct(f) + ' %';
    document.getElementById('gLead').innerHTML =
      f < 0.005 ? `Der Gletscher ist ${y} verschwunden${y > YO ? ' <span class="badge">Projektion</span>' : ''}.`
                : `des Eises von 2000 ist ${y} noch da${y > YO ? ' <span class="badge">Projektion</span>' : ''}.`;
    const sp = document.getElementById('spark');
    d3.select('#sparkDot').attr('cx', sp._sx(y)).attr('cy', sp._sy(f));

    const tot = d3.sum(G, h => h.v0 * (1 - h.f[i]));
    const share = tot > 0 ? g.v0 * (1 - f) / tot : 0;
    const lenYears = Object.keys(g.lengthCum).map(Number).filter(k => k <= y).sort((a, b) => a - b);
    const lenTxt = !Object.keys(g.lengthCum).length ? 'keine Messung in den Daten'
      : y <= Y0 ? '0 m'
      : lenYears.length ? `${fmt(g.lengthCum[lenYears.at(-1)])} m (bis ${lenYears.at(-1)})` : 'keine Messung';
    const geo = g.geo ? `${fmt(g.geo.dV, 3)} km³ zwischen ${g.geo.y0} und ${g.geo.y1} (Ø ${fmt(g.geo.dh, 1)} m Eisdicke)` : 'nicht verfügbar';
    document.getElementById('facts').innerHTML = `
      <div><dt>Fläche</dt><dd>${fmt(g.area0, 2)} km² (2000) → ${fmt(g.area[i], 2)} km² (${y})</dd></div>
      <div><dt>Ø Massenbilanz 2011–2025</dt><dd>${fmt(g.bTrend, 2)} m Wasseräquivalent pro Jahr</dd></div>
      <div><dt>Zungenrückzug seit 2000</dt><dd>${lenTxt}</dd></div>
      <div><dt>Geodätisch gemessener Volumenverlust</dt><dd>${geo}</dd></div>
      <div><dt>Anteil am Schmelzwasser</dt><dd>${pct(share)} %</dd></div>`;
  }

  // ---------- Start ----------
  layout();
  buildPanel(); setYear(Y0);
  const q = new URLSearchParams(location.search);       // z. B. ?year=2050&glacier=B36-26
  if (q.get('year')) { setYear(+q.get('year')); yearF = yearTarget; level = val(D.melted, yearF); }
  if (q.get('glacier')) select(q.get('glacier'));
  requestAnimationFrame(frame);
})();
