/* Figure: two coaxial circular loops, quasi-static fields.
   Vector potential of a loop (radius a, current I, AGM elliptic integrals):
     A_φ = (μ0 I/2π) √(a/r) [ ((2−k²)K − 2E)/k ],  k² = 4ar/((a+r)²+z²)
   B = ∇×A, E_φ = −∂A/∂t.   Secondary current from the circuit equation
     R I2 + L ∂I2/∂t = −M ∂I1/∂t    ->   I2 = −jωM I1 /(R + jωL).         */
(() => {
  'use strict';
  const MU0 = 4e-7 * Math.PI, TAU = 2 * Math.PI, $ = id => document.getElementById(id);
  const S = { a: 0.05, dr: 1, f: 100e3, R: 0.5, I0: 1, mode: 'inst', lines: true, arrows: true, evec: true };

  /* ---- unit fields of one loop (I = 1 A), centred at z = 0 ---- */
  function loop(a, r, z) {                          // returns [Aφ, Br, Bz]
    const dz2 = z * z, q = (a + r) * (a + r) + dz2, m = 4 * a * r / q;
    if (r < 1e-9) { const Bz = MU0 * a * a / (2 * Math.pow(a * a + dz2, 1.5)); return [0, 0, Bz]; }
    const [K, E] = EM.ellipKE(m), k = Math.sqrt(m);
    const Aphi = MU0 / TAU * Math.sqrt(a / r) * ((2 - m) * K - 2 * E) / k;
    const den = (a - r) * (a - r) + dz2, sq = Math.sqrt(q);
    const Bz = MU0 / (TAU * sq) * (K + (a * a - r * r - dz2) / den * E);
    const Br = MU0 / (TAU) * z / (r * sq) * (-K + (a * a + r * r + dz2) / den * E);
    return [Aphi, Br, Bz];
  }
  const b = () => S.a / 25;                         // wire radius
  const Lself = () => MU0 * S.a * (Math.log(8 * S.a / b()) - 2);
  const Mut = (a, d) => { const m = 4 * a * a / (4 * a * a + d * d), [K, E] = EM.ellipKE(m), k = Math.sqrt(m); return MU0 * a * ((2 / k - k) * K - 2 / k * E); };
  const dist = () => S.dr * S.a;

  // complex helpers
  const cmul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  const cdiv = (p, q) => { const d = q[0] * q[0] + q[1] * q[1]; return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]; };

  /* ---- circuit ---- */
  let M, L, om, gam, I2amp, Pload, Pflux, kc, GRID = null, AR = null;
  function circuit() {
    L = Lself(); M = Mut(S.a, dist()); om = TAU * S.f; kc = M / L;
    gam = cdiv([0, -om * M], [S.R, om * L]);       // I2/I1 phasor
    I2amp = Math.hypot(gam[0], gam[1]) * S.I0;
    Pload = 0.5 * I2amp * I2amp * S.R;
  }

  /* ---- precomputed spatial grids (rebuild on geometry change) ---- */
  function build(w, h) {
    const a = S.a, d = dist(), zmin = -1.55 * a, zmax = d + 1.55 * a, Hz = zmax - zmin;
    const sc = Math.min(w / (4.0 * a), h / Hz), X = w / sc / 2;      // half-width in metres
    const nx = 150, ny = Math.max(40, Math.round(nx * Hz / (2 * X)));
    const dx = 2 * X / (nx - 1), dz = Hz / (ny - 1);
    const psi1 = new Float32Array(nx * ny), psi2 = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = -X + i * dx, z = zmin + j * dz, r = Math.abs(x);
      psi1[j * nx + i] = TAU * r * loop(a, r, z)[0];
      psi2[j * nx + i] = TAU * r * loop(a, r, z - d)[0];
    }
    // sparse sample points for S arrows and E symbols
    const pts = [], sp = 0.3 * a;
    for (let z = zmin + sp / 2; z < zmax; z += sp) for (let x = -X + sp / 2; x < X; x += sp) {
      const r = Math.abs(x);
      const near = (zz) => Math.hypot(r - a, z - zz) < 0.2 * a;
      if (near(0) || near(d)) continue;
      const u1 = loop(a, r, z), u2 = loop(a, r, z - d);
      pts.push({ x, z, r, sg: x < 0 ? -1 : 1, u1, u2 });
    }
    GRID = { sc, X, zmin, zmax, nx, ny, dx, dz, psi1, psi2, pts, w, h, a, d, tmp: new Float32Array(nx * ny) };
    let smax = 0;
    for (const p of pts) {                          // peak S bound for scaling
      const Ae = Math.hypot(...cadd(p.u1[0], p.u2[0])), Bm = Math.hypot(...cadd(p.u1[1], p.u2[1]), ...cadd(p.u1[2], p.u2[2]));
      smax = Math.max(smax, om * S.I0 * S.I0 * Ae * Bm / MU0);
    }
    GRID.smax = smax || 1;
    let sav = 0;
    for (const p of pts) {
      const Ap = cadd(p.u1[0], p.u2[0]), Brp = cadd(p.u1[1], p.u2[1]), Bzp = cadd(p.u1[2], p.u2[2]), E = [om * Ap[1], -om * Ap[0]];
      sav = Math.max(sav, 0.5 * Math.hypot(E[0] * Bzp[0] + E[1] * Bzp[1], E[0] * Brp[0] + E[1] * Brp[1]) / MU0);
    }
    GRID.savg = sav || 1;
    let emax = 0;
    for (const p of pts) emax = Math.max(emax, om * Math.hypot(...cadd(p.u1[0], p.u2[0])));
    GRID.emax = emax || 1;
  }
  const cadd = (u1, u2) => { const t = [S.I0 * (u1 + gam[0] * u2), S.I0 * gam[1] * u2]; return t; };   // complex amplitude of (u1 + γ u2)

  /* ---- Poynting-flux check: ⟨S⟩ through a small torus around loop 2 ---- */
  function fluxCheck() {
    const a = S.a, d = dist(), rc = Math.min(0.35 * a, 0.4 * d), N = 360;
    let tot = 0;
    for (let i = 0; i < N; i++) {
      const th = (i + 0.5) / N * TAU, nr = Math.cos(th), nz = Math.sin(th);
      const r = a + rc * nr, z = d + rc * nz;
      const u1 = loop(a, r, z), u2 = loop(a, r, z - d);
      const Ap = [S.I0 * (u1[0] + gam[0] * u2[0]), S.I0 * gam[1] * u2[0]];
      const Brc = [S.I0 * (u1[1] + gam[0] * u2[1]), S.I0 * gam[1] * u2[1]];
      const Bzc = [S.I0 * (u1[2] + gam[0] * u2[2]), S.I0 * gam[1] * u2[2]];
      const Eph = [om * Ap[1], -om * Ap[0]];          // E = −jω A
      const re = (p, q) => 0.5 * (p[0] * q[0] + p[1] * q[1]);         // ½Re(p q*)
      const Sr = re(Eph, Bzc) / MU0, Sz = -re(Eph, Brc) / MU0;
      tot += (Sr * nr + Sz * nz) * TAU * r * rc * TAU / N;
    }
    return -tot;                                    // inward positive
  }

  /* ---- drawing ---- */
  const fm = EM.figure($('fm'), (ctx, w, h, C) => {
    if (!GRID || GRID.w !== w || GRID.h !== h) build(w, h);
    const G = GRID, sc = G.sc, cx = w / 2, zc = (G.zmin + G.zmax) / 2, cy = h / 2;
    const px = x => cx + x * sc, pz = z => cy - (z - zc) * sc;
    const ph = TAU * play.t;
    const re = (c) => c[0] * Math.cos(ph) - c[1] * Math.sin(ph);          // Re(c e^{jφ})

    // axis
    ctx.setLineDash([3, 5]); ctx.strokeStyle = C.gridStrong; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke(); ctx.setLineDash([]);

    // B lines: equal flux steps of the instantaneous total flux function
    if (S.lines) {
      const g1 = [S.I0, 0], g2 = [S.I0 * gam[0], S.I0 * gam[1]];
      const c1 = Math.cos(ph) * g1[0] - Math.sin(ph) * g1[1], c2 = Math.cos(ph) * g2[0] - Math.sin(ph) * g2[1];
      const v = G.tmp, n = G.nx * G.ny;
      for (let k = 0; k < n; k++) v[k] = c1 * G.psi1[k] + c2 * G.psi2[k];
      const delta = MU0 * S.a * S.I0 / 6;
      ctx.lineWidth = 1.25; ctx.strokeStyle = EM.rgba(C.B, 0.75); ctx.beginPath();
      EM.contours(v, G.nx, G.ny, -G.X, G.zmin, G.dx, G.dz, delta, (k, x1, z1, x2, z2) => {
        if (k === 0) return; ctx.moveTo(px(x1), pz(z1)); ctx.lineTo(px(x2), pz(z2));
      });
      ctx.stroke();
    }

    // E_φ glyphs and S arrows
    const lmax = 0.3 * S.a * sc * 0.95;
    for (const p of G.pts) {
      const Ap = cadd(p.u1[0], p.u2[0]), Brp = cadd(p.u1[1], p.u2[1]), Bzp = cadd(p.u1[2], p.u2[2]);
      const Eph = [om * Ap[1], -om * Ap[0]];                          // −jωA
      let sr, sz;
      if (S.mode === 'avg') { sr = 0.5 * (Eph[0] * Bzp[0] + Eph[1] * Bzp[1]) / MU0; sz = -0.5 * (Eph[0] * Brp[0] + Eph[1] * Brp[1]) / MU0; }
      else { const E = re(Eph); sr = E * re(Bzp) / MU0; sz = -E * re(Brp) / MU0; }
      if (S.evec && S.mode !== 'avg' && Math.round(p.x / (0.3 * S.a)) % 2 === 0 && Math.round(p.z / (0.3 * S.a)) % 2 === 0) {
        const E = re(Eph), mag = Math.pow(Math.min(1, Math.abs(E) / G.emax), 0.6);
        if (mag > 0.05) {
          const into = E * p.sg < 0;                                  // φ̂ points into the page at x>0
          (into ? EM.cross : EM.dot)(ctx, px(p.x), pz(p.z), 2 + 3.5 * mag, EM.rgba(C.E, 0.35 + 0.6 * mag), 1.2);
        }
      }
      if (S.arrows) {
        const mag = Math.hypot(sr, sz) / (S.mode === 'avg' ? G.savg : G.smax);
        if (mag < 0.004) continue;
        const Lh = lmax * Math.min(1, Math.pow(mag, 0.5)), sx = sr * p.sg, ux = sx / Math.hypot(sx, sz), uz = sz / Math.hypot(sx, sz);
        const x = px(p.x), y = pz(p.z);
        EM.arrow(ctx, x - ux * Lh / 2, y + uz * Lh / 2, x + ux * Lh / 2, y - uz * Lh / 2, { color: C.S, w: 2, head: 6 });
      }
    }

    // the loops (cross-sections at ±a)
    const I1 = S.I0 * Math.cos(ph), I2 = re([S.I0 * gam[0], S.I0 * gam[1]]);
    for (const [z, I, name] of [[0, I1, '1'], [dist(), I2, '2']]) for (const s of [-1, 1]) {
      const x = px(s * S.a), y = pz(z), rad = Math.max(5, b() * sc);
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
      const into = I * s > 0;                                         // I>0 flows along +φ̂
      ctx.strokeStyle = ctx.fillStyle = C.paper; ctx.lineWidth = 1.2;
      if (Math.abs(I) > 0.04 * S.I0) {
        if (into) { const k = rad * 0.55; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(x, y, Math.max(1.3, rad * 0.25), 0, TAU); ctx.fill(); }
      }
      if (s === 1) EM.text(ctx, 'loop ' + name + (name === '1' ? ' (driven)' : ' (load R)'), x + rad + 6, y + 4, { color: C.ink, font: '12px system-ui' });
    }
    EM.chip(ctx, S.mode === 'avg' ? 'arrows: time-averaged S' : 'arrows: instantaneous S', 12, 22, C.S);
    EM.chip(ctx, 'blue: B lines at equal flux steps', 12, 42, C.B);
    EM.chip(ctx, 'red ⊙ ⊗: E_φ (circles the axis)', 12, 62, C.E);
  });

  /* ---- Figure 2: currents over one cycle ---- */
  const fi = EM.figure($('fi'), (ctx, w, h, C) => {
    const m = { l: 14, r: 14, t: 22, b: 22 }, pw = w - m.l - m.r, ph = h - m.t - m.b, N = 160;
    const X = t => m.l + t * pw, Y = v => m.t + ph / 2 * (1 - v);
    ctx.strokeStyle = C.gridStrong; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m.l, Y(0)); ctx.lineTo(m.l + pw, Y(0)); ctx.stroke();
    const imax = Math.max(1, I2amp / S.I0);
    const curve = (fn, color, wd, dash) => { ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.setLineDash(dash || []); ctx.beginPath(); for (let i = 0; i <= N; i++) { const t = i / N, y = fn(t); i ? ctx.lineTo(X(t), Y(y)) : ctx.moveTo(X(t), Y(y)); } ctx.stroke(); ctx.setLineDash([]); };
    const i1 = t => Math.cos(TAU * t), i2 = t => (gam[0] * Math.cos(TAU * t) - gam[1] * Math.sin(TAU * t));
    curve(t => i1(t) / imax, C.ink, 1.8);
    curve(t => i2(t) / imax, C.J, 1.8);
    const c = ((play.t % 1) + 1) % 1;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(c), m.t); ctx.lineTo(X(c), m.t + ph); ctx.stroke();
    EM.text(ctx, 'I₁ (ink)   I₂ (violet)   scaled to the larger amplitude', m.l, 14, { font: '11px system-ui' });
    EM.text(ctx, `I₂ lags −I₁ by ${(90 - Math.atan2(S.R, om * L) * 180 / Math.PI).toFixed(0)}°  (ωL/R = ${(om * L / S.R).toFixed(1)})`, m.l, h - 6, { font: '11px system-ui' });
  });

  /* ---- Figure 3: M(d) ---- */
  const fmd = EM.figure($('fmd'), (ctx, w, h, C) => {
    const m = { l: 52, r: 16, t: 18, b: 34 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
    const x0 = Math.log10(0.1), x1 = Math.log10(10), a = S.a;
    const yv = d => Math.log10(Mut(a, d * a)), y1 = yv(0.1), y0 = yv(10);
    const X = d => m.l + (Math.log10(d) - x0) / (x1 - x0) * pw, Y = v => m.t + (y1 - v) / (y1 - y0) * ph;
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    for (const d of [0.1, 0.2, 0.5, 1, 2, 5, 10]) { ctx.beginPath(); ctx.moveTo(X(d), m.t); ctx.lineTo(X(d), m.t + ph); ctx.stroke(); EM.text(ctx, String(d), X(d), h - 18, { align: 'center', font: '11px system-ui' }); }
    EM.text(ctx, 'd / a', m.l + pw, h - 4, { align: 'right', font: '11px system-ui' });
    for (let e = Math.ceil(y0); e <= Math.floor(y1); e++) { ctx.beginPath(); ctx.moveTo(m.l, Y(e)); ctx.lineTo(m.l + pw, Y(e)); ctx.stroke(); EM.text(ctx, EM.si(Math.pow(10, e), 'H', 1).replace(' ', ''), m.l - 6, Y(e) + 4, { align: 'right', font: '11px system-ui' }); }
    // exact
    ctx.strokeStyle = C.B; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let i = 0; i <= 160; i++) { const d = Math.pow(10, x0 + (x1 - x0) * i / 160), v = yv(d); i ? ctx.lineTo(X(d), Y(v)) : ctx.moveTo(X(d), Y(v)); }
    ctx.stroke();
    // 1/d³ asymptote, M = μ0 π a⁴ / (2 d³)
    ctx.setLineDash([5, 4]); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.3; ctx.beginPath();
    let st = false;
    for (let i = 0; i <= 80; i++) { const d = Math.pow(10, Math.log10(1.5) + (x1 - Math.log10(1.5)) * i / 80), v = Math.log10(MU0 * Math.PI * a ** 4 / (2 * Math.pow(d * a, 3))); st ? ctx.lineTo(X(d), Y(v)) : ctx.moveTo(X(d), Y(v)); st = true; }
    ctx.stroke(); ctx.setLineDash([]);
    EM.text(ctx, 'M ∝ 1/d³ for d ≫ a', X(4), Y(Math.log10(MU0 * Math.PI * a ** 4 / (2 * Math.pow(4 * a, 3)))) - 12, { font: '11px system-ui', color: C.ink });
    const d = S.dr;
    ctx.fillStyle = C.S; ctx.beginPath(); ctx.arc(X(d), Y(yv(d)), 6, 0, TAU); ctx.fill();
    ctx.strokeStyle = C.paper; ctx.lineWidth = 2; ctx.stroke();
  });
  $('fmd').addEventListener('pointerdown', function mv(e) {
    const el = $('fmd'), setx = ev => {
      const r = el.getBoundingClientRect(), x = (ev.clientX - r.left), pw = r.width - 68;
      const lg = -1 + (x - 52) / pw * 2, d = Math.max(0.1, Math.min(4, Math.pow(10, lg)));
      dSlider.set(d);
    };
    setx(e); el.setPointerCapture(e.pointerId);
    const up = () => { el.removeEventListener('pointermove', setx); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', setx); el.addEventListener('pointerup', up);
  });

  function readouts() {
    $('rM').textContent = EM.si(M, 'H'); $('rK').textContent = 'k = ' + kc.toFixed(3);
    $('rI2').textContent = EM.si(I2amp, 'A'); $('rI2s').textContent = (I2amp / S.I0 * 100).toFixed(1) + '% of I₁';
    $('rPL').textContent = EM.si(Pload, 'W');
    $('rPS').textContent = EM.si(Pflux, 'W');
    $('rRat').textContent = (Pflux / Pload).toFixed(4);
  }
  function recompute() { circuit(); GRID = null; Pflux = fluxCheck(); readouts(); draw(); }
  function draw() { fm.draw(); fi.draw(); fmd.draw(); }

  EM.range($('a'), { fmt: v => v.toFixed(1) + ' cm', on: v => { S.a = v / 100; recompute(); } });
  const dSlider = EM.range($('dr'), { fmt: v => v.toFixed(2) + ' a', on: v => { S.dr = v; recompute(); } });
  EM.range($('f'), { fmt: v => EM.si(v, 'Hz', 3), conv: v => Math.pow(10, v), on: v => { S.f = v; recompute(); } });
  EM.range($('R'), { fmt: v => EM.si(v, 'Ω', 3), conv: v => Math.pow(10, v), on: v => { S.R = v; recompute(); } });
  S.a = +$('a').value / 100; S.dr = +$('dr').value; S.f = Math.pow(10, +$('f').value); S.R = Math.pow(10, +$('R').value);
  EM.seg('mode', v => { S.mode = v; draw(); });
  S.mode = document.querySelector('input[name="mode"]:checked').value;
  EM.toggle('tB', v => { S.lines = v; draw(); });
  EM.toggle('tS', v => { S.arrows = v; draw(); });
  EM.toggle('tE', v => { S.evec = v; draw(); });
  const speed = EM.range($('spd'), { fmt: v => v.toFixed(2) + ' cyc/s' });
  const play = EM.player({ button: $('play'), frame() { } });
  play.frame = (t, dt) => { if (dt) { /* t already advanced by player at speed 1: rescale */ } draw(); };
  // the player advances t at `speed`; map slider into it
  play.speed = speed.get(); $('spd').addEventListener('input', () => play.speed = speed.get());
  circuit(); Pflux = fluxCheck(); readouts(); draw();
})();
