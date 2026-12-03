/* Figure: Hertzian (short) dipole, exact fields in the r–θ plane.
   Units: λ = 1, amplitude k³p0/(4πε0) = 1, so only ratios mean anything.
   With phase ph = kr − ωt (e^{-iωt} convention):
     E_r  = 2cosθ [cos ph /u³ + sin ph /u²]
     E_θ  = sinθ [(1/u³ − 1/u) cos ph + sin ph /u²]
     cB_φ = sinθ [ sin ph /u² − cos ph /u ]                 (u = kr)
   S_r = E_θ·cB_φ, S_θ = −E_r·cB_φ (same units).                           */
(() => {
  'use strict';
  const TAU = 2 * Math.PI, $ = id => document.getElementById(id);
  const V = { W: 3, map: true, evec: true, sarr: true };

  function fld(rho, th, ph0) {                      // rho = r/λ, ph0 = ωt
    const u = TAU * rho, ph = u - ph0, c = Math.cos(ph), s = Math.sin(ph);
    const st = Math.sin(th), ct = Math.cos(th), u2 = u * u, u3 = u2 * u;
    const Er = 2 * ct * (c / u3 + s / u2);
    const Et = st * ((1 / u3 - 1 / u) * c + s / u2);
    const cB = st * (s / u2 - c / u);
    return [Er, Et, cB];
  }
  const Sr = (rho, th, p) => { const f = fld(rho, th, p); return f[1] * f[2]; };

  // flux through a sphere (midpoint rule in θ), units λ = 1
  function flux(rho, p) {
    const N = 160; let sum = 0;
    for (let i = 0; i < N; i++) { const th = (i + 0.5) / N * Math.PI; sum += Sr(rho, th, p) * Math.sin(th); }
    return sum * Math.PI / N * TAU * rho * rho;
  }
  const RHO_A = 0.1, RHO_B = 1.5, NT = 96;
  const fa = [], fb = [];
  for (let k = 0; k < NT; k++) { fa.push(flux(RHO_A, k / NT * TAU)); fb.push(flux(RHO_B, k / NT * TAU)); }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const mA = mean(fa), mB = mean(fb);
  function patt(rho) {                               // time-averaged S_r r² vs θ, normalised to the max
    const N = 91, out = [];
    for (let i = 0; i < N; i++) {
      const th = i / (N - 1) * Math.PI; let a = 0;
      for (let k = 0; k < 48; k++) a += Sr(rho, th, k / 48 * TAU);
      out.push(a / 48 * rho * rho);
    }
    const m = Math.max(...out.map(Math.abs)); return out.map(v => v / m);
  }
  const pNear = patt(RHO_A), pFar = patt(RHO_B);

  let phase = 0;

  /* ---------- Figure 1: the field map ---------- */
  const off = document.createElement('canvas'), octx = off.getContext('2d');
  function geom(w, h) {                                // pixels per λ, centre
    const sc = w / V.W; return { sc, cx: w / 2, cy: h / 2 };
  }
  const f1 = EM.figure($('fm'), (ctx, w, h, C) => {
    const { sc, cx, cy } = geom(w, h);
    if (V.map) {
      const gw = Math.min(300, Math.ceil(w / 2.2)), gh = Math.ceil(gw * h / w);
      if (off.width !== gw || off.height !== gh) { off.width = gw; off.height = gh; }
      const img = octx.createImageData(gw, gh), bg = EM.hex(C.plate), pos = EM.hex(C.S), neg = EM.mix(C.plate, C.ink, 0.62);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const x = ((i + 0.5) / gw - 0.5) * V.W, z = (0.5 - (j + 0.5) / gh) * V.W * h / w;
        const rho = Math.hypot(x, z), idx = (j * gw + i) * 4;
        let t = 0;
        if (rho > 0.02) {
          const th = Math.atan2(Math.abs(x), z), s = Sr(rho, th, phase);
          t = Math.max(-1, Math.min(1, Math.asinh(s / 2e-3) / 8.5 * 1.7));
        }
        const tgt = t >= 0 ? pos : neg, a = Math.abs(t) * 0.92;
        img.data[idx] = bg[0] + (tgt[0] - bg[0]) * a; img.data[idx + 1] = bg[1] + (tgt[1] - bg[1]) * a;
        img.data[idx + 2] = bg[2] + (tgt[2] - bg[2]) * a; img.data[idx + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, w, h);
    }
    // reference circles
    ctx.setLineDash([3, 5]); ctx.lineWidth = 1; ctx.strokeStyle = C.gridStrong;
    for (const [r, lab] of [[1 / TAU, 'kr = 1'], [1, 'r = λ'], [2, 'r = 2λ']]) {
      if (r * sc > Math.hypot(w, h) / 2) continue;
      ctx.beginPath(); ctx.arc(cx, cy, r * sc, 0, TAU); ctx.stroke();
      EM.text(ctx, lab, cx + r * sc * 0.707 + 3, cy - r * sc * 0.707 - 3, { font: '11px system-ui', color: C.dim });
    }
    ctx.setLineDash([]);

    // E vectors
    if (V.evec) {
      const step = Math.max(34, Math.min(52, w / 20)), lmax = step * 0.78;
      for (let j = -Math.ceil(h / step / 2); j <= Math.ceil(h / step / 2); j++) for (let i = -Math.ceil(w / step / 2); i <= Math.ceil(w / step / 2); i++) {
        const px = cx + (i + 0.25) * step, py = cy + (j + 0.25) * step;
        if (px < 4 || px > w - 4 || py < 4 || py > h - 4) continue;
        const x = (px - cx) / sc, z = (cy - py) / sc, rho = Math.hypot(x, z);
        if (rho < 0.09) continue;
        const th = Math.atan2(Math.abs(x), z), [Er, Et] = fld(rho, th, phase), sg = x < 0 ? -1 : 1;
        const ex = (Er * Math.sin(th) + Et * Math.cos(th)) * sg, ez = Er * Math.cos(th) - Et * Math.sin(th);
        const mag = Math.hypot(ex, ez); if (mag < 1e-9) continue;
        const L = lmax * Math.min(1, Math.pow(mag / 0.5, 0.33));
        EM.arrow(ctx, px - ex / mag * L / 2, py + ez / mag * L / 2, px + ex / mag * L / 2, py - ez / mag * L / 2,
          { color: EM.rgba(C.E, 0.82), w: 1.3, head: 4.5 });
      }
    }
    // S arrows
    if (V.sarr) {
      const step = Math.max(70, Math.min(110, w / 9)), lmax = step * 0.8;
      for (let j = -Math.ceil(h / step / 2); j <= Math.ceil(h / step / 2); j++) for (let i = -Math.ceil(w / step / 2); i <= Math.ceil(w / step / 2); i++) {
        const px = cx + (i + 0.5) * step, py = cy + (j + 0.5) * step;
        if (px < 8 || px > w - 8 || py < 8 || py > h - 8) continue;
        const x = (px - cx) / sc, z = (cy - py) / sc, rho = Math.hypot(x, z);
        if (rho < 0.2) continue;
        const th = Math.atan2(Math.abs(x), z), [Er, Et, cB] = fld(rho, th, phase), sg = x < 0 ? -1 : 1;
        const sr = Et * cB, sth = -Er * cB;
        const sx = (sr * Math.sin(th) + sth * Math.cos(th)) * sg, sz = sr * Math.cos(th) - sth * Math.sin(th);
        const mag = Math.hypot(sx, sz); if (mag < 1e-7) continue;
        const L = lmax * Math.min(1, Math.pow(mag / 0.02, 0.4));
        EM.arrow(ctx, px - sx / mag * L / 2, py + sz / mag * L / 2, px + sx / mag * L / 2, py - sz / mag * L / 2,
          { color: C.S, w: 2.1, head: 6.5 });
      }
    }
    // the dipole itself
    const half = Math.max(9, 0.03 * sc), q = Math.cos(phase);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy - half); ctx.lineTo(cx, cy + half); ctx.stroke();
    for (const [s, y] of [[1, cy - half], [-1, cy + half]]) {
      ctx.fillStyle = EM.rgba(C.E, 0.25 + 0.75 * Math.abs(q)); ctx.beginPath(); ctx.arc(cx, y, 5, 0, TAU); ctx.fill();
      EM.text(ctx, q * s >= 0 ? '+' : '−', cx, y + 4, { align: 'center', color: C.paper, font: 'bold 11px system-ui' });
    }
    EM.chip(ctx, 'dipole axis ↑', cx + 12, cy - half - 10, C.muted);
    if (V.map) EM.chip(ctx, 'tint: S_r  amber = outward, grey = inward', 12, h - 12, C.muted);
  });

  // hover probe
  const tip = $('tip');
  $('fm').addEventListener('pointermove', e => {
    const r = $('fm').getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const { sc, cx, cy } = geom(r.width, r.height), x = (px - cx) / sc, z = (cy - py) / sc, rho = Math.hypot(x, z);
    if (rho < 0.03) { tip.hidden = true; return; }
    const th = Math.atan2(Math.abs(x), z), [Er, Et, cB] = fld(rho, th, phase);
    tip.hidden = false; tip.style.left = px + 'px'; tip.style.top = py + 'px';
    tip.textContent = `r = ${rho.toFixed(2)}λ  θ = ${(th * 57.2958).toFixed(0)}°  E/cB = ${Math.abs(cB) > 1e-9 ? (Et / cB).toFixed(2) : '–'}`;
  });
  $('fm').addEventListener('pointerleave', () => tip.hidden = true);

  /* ---------- Figure 2a: angular pattern ---------- */
  const f2 = EM.figure($('fpat'), (ctx, w, h, C) => {
    const cx = w / 2, cy = h / 2 + 8, R = Math.min(w / 2 - 14, h / 2 - 22);
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    for (const k of [0.5, 1]) { ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, TAU); ctx.stroke(); }
    ctx.strokeStyle = C.gridStrong; ctx.beginPath(); ctx.moveTo(cx, cy - R - 8); ctx.lineTo(cx, cy + R + 8); ctx.moveTo(cx - R - 8, cy); ctx.lineTo(cx + R + 8, cy); ctx.stroke();
    const poly = (arr, f, color, wd, dash) => {
      ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.setLineDash(dash || []); ctx.beginPath();
      let first = true;
      for (const sg of [1, -1]) for (let i = 0; i < arr.length; i++) {
        const ii = sg === 1 ? i : arr.length - 1 - i, th = ii / (arr.length - 1) * Math.PI, v = Math.max(0, f(arr[ii], th));
        const x = cx + sg * R * v * Math.sin(th), y = cy - R * v * Math.cos(th);
        first ? ctx.moveTo(x, y) : ctx.lineTo(x, y); first = false;
      }
      ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    };
    poly(pNear, a => a, C.dim, 1.6, [4, 3]);
    poly(pFar, a => a, C.S, 2.6);
    poly(pFar, (a, th) => Math.pow(Math.sin(th), 2), C.ink, 1, [1, 3]);
    EM.text(ctx, '⟨S_r⟩ r² normalised', 10, 16, { font: '11px system-ui' });
    EM.text(ctx, `solid: r = ${RHO_B}λ`, w - 10, h - 24, { align: 'right', color: C.S, font: '11px system-ui' });
    EM.text(ctx, `dashed: r = ${RHO_A}λ`, w - 10, h - 10, { align: 'right', font: '11px system-ui' });
    EM.text(ctx, 'dotted: sin²θ', w - 10, h - 38, { align: 'right', color: C.ink, font: '11px system-ui' });
  });

  /* ---------- Figure 2b: flux through two spheres over a cycle ---------- */
  const f3 = EM.figure($('fflux'), (ctx, w, h, C) => {
    const m = { l: 12, r: 12, t: 22, b: 22 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
    const amax = Math.max(...fa.map(Math.abs), ...fb.map(Math.abs));
    const X = k => m.l + k / NT * pw, Y = v => m.t + ph / 2 * (1 - v / amax);
    ctx.strokeStyle = C.gridStrong; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m.l, Y(0)); ctx.lineTo(m.l + pw, Y(0)); ctx.stroke();
    const line = (arr, color, wd) => { ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.beginPath(); for (let k = 0; k <= NT; k++) { const v = arr[k % NT]; k ? ctx.lineTo(X(k), Y(v)) : ctx.moveTo(X(k), Y(v)); } ctx.stroke(); };
    line(fa, C.dim, 1.6); line(fb, C.S, 2.6);
    ctx.setLineDash([5, 4]); ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m.l, Y(mB)); ctx.lineTo(m.l + pw, Y(mB)); ctx.stroke(); ctx.setLineDash([]);
    const c = (((phase / TAU) % 1) + 1) % 1 * NT;
    ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(X(c), m.t); ctx.lineTo(X(c), m.t + ph); ctx.stroke();
    EM.text(ctx, `net power through a sphere: r = ${RHO_A}λ (grey) and r = ${RHO_B}λ (amber)`, m.l, 14, { font: '11px system-ui' });
    EM.text(ctx, 'one period →   dashed = common mean', m.l, h - 6, { font: '11px system-ui' });
  });

  function readouts() {
    $('rA').textContent = mA.toFixed(5);
    $('rB').textContent = mB.toFixed(5);
    $('rRatio').textContent = (mA / mB).toFixed(5);
    $('rTh').textContent = (1 / (3 * Math.PI)).toFixed(5);
    let eE = 0, eB = 0;                              // peak E_θ and peak cB_φ at r = 3λ, θ = 60°
    for (let k = 0; k < 48; k++) { const f = fld(3, 1.0472, k / 48 * TAU); eE = Math.max(eE, Math.abs(f[1])); eB = Math.max(eB, Math.abs(f[2])); }
    $('rEB').textContent = (eE / eB).toFixed(3);
  }

  EM.range($('W'), { fmt: v => v.toFixed(1) + ' λ', on: v => { V.W = v; f1.draw(); } });
  V.W = +$('W').value;
  EM.toggle('tMap', v => { V.map = v; f1.draw(); });
  EM.toggle('tE', v => { V.evec = v; f1.draw(); });
  EM.toggle('tS', v => { V.sarr = v; f1.draw(); });
  const speed = EM.range($('spd'), { fmt: v => v.toFixed(2) + ' cyc/s' });

  const play = EM.player({ button: $('play'), frame() { } });
  play.frame = (t, dt) => { if (dt) phase += dt * speed.get() * TAU; f1.draw(); f3.draw(); readouts(); };
  readouts(); f2.draw();
})();
