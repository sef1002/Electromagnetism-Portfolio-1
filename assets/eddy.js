/* Figure: eddy-current brake. A thin conducting sheet moves at v through a
   circular patch of uniform B0 (out of the page). Low magnetic Reynolds number,
   so the induced field is neglected and the currents follow from ∇·J = 0:
     inside (ρ<R):  J = (0, −σ v B0 / 2)         uniform
     outside:       J = (σ v B0 R²/2ρ⁴)(−2xy, x²−y²)   a 2-D dipole return flow
   This gives exactly  P = ½ σ v² B0² π R² t   and   F = ½ σ v B0² π R² t.     */
(() => {
  'use strict';
  const TAU = 2 * Math.PI, MU0 = 4e-7 * Math.PI, $ = id => document.getElementById(id);
  const MAT = { al: 3.5e7, cu: 5.96e7, fe: 1.0e7 };
  const S = { v: 2, B: 0.4, R: 0.03, t: 3e-3, mat: 'al', lines: true, heat: true, force: true };
  const sig = () => MAT[S.mat], A = () => sig() * S.v * S.B / 2;           // |J| inside

  function Jat(x, y) {                          // x, y in metres
    const rho2 = x * x + y * y, R2 = S.R * S.R;
    if (rho2 < R2) return [0, -A()];
    const k = A() * R2 / (rho2 * rho2);
    return [-2 * k * x * y, k * (x * x - y * y)];
  }
  const P_ana = () => 0.5 * sig() * S.v * S.v * S.B * S.B * Math.PI * S.R * S.R * S.t;
  const F_ana = () => 0.5 * sig() * S.v * S.B * S.B * Math.PI * S.R * S.R * S.t;

  // numerical checks: integrate J²/σ over the plane (rings split exactly at ρ = R), F = ∫ J×B
  function numeric() {
    let Pin = 0, Pout = 0, F = 0;
    const R = S.R, nth = 72, ni = 60, no = 500;
    const ring = (r0, r1, inside) => {
      const rm = Math.sqrt((r0 * r0 + r1 * r1) / 2), dA = (r1 * r1 - r0 * r0) / 2 * TAU / nth;
      for (let j = 0; j < nth; j++) {
        const th = (j + 0.5) / nth * TAU, J = Jat(rm * Math.cos(th), rm * Math.sin(th)), p = (J[0] * J[0] + J[1] * J[1]) / sig() * dA * S.t;
        if (inside) { Pin += p; F += J[1] * S.B * dA * S.t; } else Pout += p;
      }
    };
    for (let i = 0; i < ni; i++) ring(R * i / ni, R * (i + 1) / ni, true);
    for (let i = 0; i < no; i++) ring(R * Math.pow(4000, i / no), R * Math.pow(4000, (i + 1) / no), false);
    return { Pin, Pout, F: -F };
  }

  /* ---- streamlines by RK4 on J/|J| ---- */
  let lines = [], lw = 0, lh = 0;
  function build(w, h) {
    lw = w; lh = h; lines = [];
    const sc = Math.min(w, h) * 0.38 / S.R;     // px per metre (R spans 0.38 of the short side)
    const cx = w / 2, cy = h / 2, step = 2.2 / sc;
    const dir = (x, y) => { const j = Jat(x, y), m = Math.hypot(j[0], j[1]) || 1; return [j[0] / m, j[1] / m]; };
    const levels = [-0.93, -0.8, -0.62, -0.42, -0.2, 0.2, 0.42, 0.62, 0.8, 0.93];
    for (const c of levels) {
      let x = c * S.R, y = 0; const pts = [[cx + x * sc, cy - y * sc]], x0 = x, y0 = y;
      for (let n = 0; n < 3000; n++) {
        const k1 = dir(x, y), k2 = dir(x + k1[0] * step / 2, y + k1[1] * step / 2), k3 = dir(x + k2[0] * step / 2, y + k2[1] * step / 2), k4 = dir(x + k3[0] * step, y + k3[1] * step);
        x += step * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6; y += step * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6;
        const X = cx + x * sc, Y = cy - y * sc;
        pts.push([X, Y]);
        if (X < -w || X > 2 * w || Y < -h || Y > 2 * h) break;
        if (n > 40 && Math.hypot(x - x0, y - y0) < step * 1.2) { pts.push(pts[0]); break; }
      }
      lines.push({ c, pts });
    }
    return sc;
  }
  let SC = 1;

  const off = document.createElement('canvas'), octx = off.getContext('2d');
  const fm = EM.figure($('fm'), (ctx, w, h, C) => {
    if (lw !== w || lh !== h || fm.dirty) { SC = build(w, h); fm.dirty = false; }
    const cx = w / 2, cy = h / 2, Rp = S.R * SC, tt = play.t;

    // the plate: tint + lattice sliding to the right at a speed ∝ v
    ctx.fillStyle = EM.rgba(C.ink, 0.035); ctx.fillRect(0, 0, w, h);
    const gap = 34, shift = (tt * S.v * 22) % gap;
    ctx.fillStyle = EM.rgba(C.ink, 0.28);
    for (let y = gap / 2; y < h; y += gap) for (let x = -gap + shift; x < w + gap; x += gap) { ctx.fillRect(x - 1, y - 1, 2, 2); }

    // Joule-heating map ∝ J²
    if (S.heat) {
      const gw = Math.min(260, Math.ceil(w / 2.5)), gh = Math.ceil(gw * h / w);
      if (off.width !== gw || off.height !== gh) { off.width = gw; off.height = gh; }
      const img = octx.createImageData(gw, gh), col = EM.hex(C.J), j0 = A() * A();
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const x = ((i + 0.5) / gw * w - cx) / SC, y = (cy - (j + 0.5) / gh * h) / SC, Jv = Jat(x, y), q = (Jv[0] * Jv[0] + Jv[1] * Jv[1]) / j0;
        const a = Math.min(0.62, Math.pow(q, 0.45) * 0.55), idx = (j * gw + i) * 4;
        img.data[idx] = col[0]; img.data[idx + 1] = col[1]; img.data[idx + 2] = col[2]; img.data[idx + 3] = a * 255;
      }
      octx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, w, h);
    }
    // magnet patch
    ctx.fillStyle = EM.rgba(C.B, 0.07); ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, TAU); ctx.fill();
    ctx.setLineDash([5, 4]); ctx.strokeStyle = C.B; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const x = (i + (j & 1) * 0.5) * 0.22 * S.R, y = j * 0.19 * S.R;
      if (Math.hypot(x, y) < S.R * 0.9) EM.dot(ctx, cx + x * SC, cy - y * SC, 3.1, EM.rgba(C.B, 0.9), 1);
    }
    // current lines, with moving dashes
    if (S.lines) {
      ctx.lineWidth = 1.7; ctx.lineCap = 'butt';
      for (const L of lines) {
        ctx.strokeStyle = EM.rgba(C.J, 0.38); ctx.setLineDash([]); ctx.beginPath(); L.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        ctx.strokeStyle = C.J; ctx.setLineDash([3, 13]); ctx.lineDashOffset = -tt * 40 * Math.min(2, 0.4 + S.v * 0.3); ctx.beginPath(); L.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        ctx.setLineDash([]);
        const m = Math.floor(L.pts.length * 0.0); const p0 = L.pts[1], p1 = L.pts[3];       // arrowhead at the start (inside the patch)
        if (L.pts.length > 4) EM.arrow(ctx, p0[0], p0[1], p1[0] + (p1[0] - p0[0]) * 2, p1[1] + (p1[1] - p0[1]) * 2, { color: C.J, w: 1.7, head: 8 });
      }
    }
    // force density f = J×B on the plate: points backward (−x)
    if (S.force) {
      for (const [x, y] of [[-0.55, 0.45], [-0.55, -0.45], [0.0, 0.0], [0.55, 0.45], [0.55, -0.45], [0, 0.7], [0, -0.7]]) {
        const X = cx + x * Rp, Y = cy - y * Rp;
        EM.arrow(ctx, X + 15, Y, X - 15, Y, { color: C.ink, w: 2.6, head: 9 });
      }
    }
    // velocity
    EM.arrow(ctx, w - 130, 28, w - 56, 28, { color: C.ink, w: 2, head: 9 });
    EM.text(ctx, 'plate velocity v', w - 130, 46, { font: '12px system-ui', color: C.ink });
    EM.chip(ctx, 'B out of page, inside the dashed circle only', 12, 22, C.B);
    EM.chip(ctx, 'violet: current J (streamlines)  ·  shade: J² heating', 12, 42, C.J);
    if (S.force) EM.chip(ctx, 'arrows: force on the plate, f = J×B (backwards)', 12, 62, C.ink);
  });

  /* ---- Figure 2: where the power goes ---- */
  const fb = EM.figure($('fb'), (ctx, w, h, C) => {
    const n = numeric(), P = n.Pin + n.Pout, m = { l: 14, r: 14 }, bw = w - m.l - m.r, y1 = 34, bh = 26, y2 = 98;
    EM.text(ctx, 'mechanical power put in:  F · v', m.l, y1 - 9, { font: '12px system-ui', color: C.ink });
    ctx.fillStyle = EM.rgba(C.ink, 0.8); ctx.fillRect(m.l, y1, bw, bh);
    EM.text(ctx, EM.si(n.F * S.v, 'W'), m.l + bw / 2, y1 + 17, { align: 'center', color: C.paper, font: '600 13px system-ui' });
    EM.text(ctx, 'heat produced (J²/σ)', m.l, y2 - 9, { font: '12px system-ui', color: C.ink });
    const wi = n.Pin / P * bw;
    ctx.fillStyle = EM.rgba(C.J, 0.95); ctx.fillRect(m.l, y2, wi, bh); ctx.fillStyle = EM.rgba(C.J, 0.5); ctx.fillRect(m.l + wi, y2, bw - wi, bh);
    EM.text(ctx, 'inside the field: ' + (n.Pin / P * 100).toFixed(0) + '%', m.l + wi / 2, y2 + 17, { align: 'center', color: C.paper, font: '600 12px system-ui' });
    EM.text(ctx, 'in the return paths: ' + (n.Pout / P * 100).toFixed(0) + '%', m.l + wi + (bw - wi) / 2, y2 + 17, { align: 'center', color: C.paper, font: '600 12px system-ui' });
    // connectors
    ctx.strokeStyle = C.rule; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(m.l, y1 + bh); ctx.lineTo(m.l, y2); ctx.moveTo(m.l + bw, y1 + bh); ctx.lineTo(m.l + bw, y2); ctx.stroke(); ctx.setLineDash([]);
    EM.text(ctx, 'half of the heat appears where B = 0: the currents carry the energy there', m.l, h - 8, { font: '11px system-ui' });
  });

  function readouts() {
    const n = numeric(), Rm = MU0 * sig() * S.v * S.t;
    $('rJ').textContent = EM.si(A(), 'A/m²');
    $('rP').textContent = EM.si(n.Pin + n.Pout, 'W');
    $('rF').textContent = EM.si(n.F, 'N');
    $('rFv').textContent = EM.si(n.F * S.v, 'W');
    $('rRat').textContent = ((n.Pin + n.Pout) / (n.F * S.v)).toFixed(4);
    $('rRm').textContent = Rm.toFixed(3);
    $('stRm').classList.toggle('warn', Rm > 0.3);
    $('rRmS').textContent = Rm > 0.3 ? 'μ₀σvt: too large for the model' : 'μ₀σvt, must be ≪ 1';
  }
  function all() { fm.dirty = true; readouts(); fm.draw(); fb.draw(); }

  EM.range($('v'), { fmt: v => v.toFixed(1) + ' m/s', on: v => { S.v = v; all(); } });
  EM.range($('B'), { fmt: v => v.toFixed(2) + ' T', on: v => { S.B = v; all(); } });
  EM.range($('R'), { fmt: v => v.toFixed(1) + ' cm', on: v => { S.R = v / 100; all(); } });
  EM.range($('t'), { fmt: v => v.toFixed(1) + ' mm', on: v => { S.t = v / 1000; all(); } });
  S.v = +$('v').value; S.B = +$('B').value; S.R = +$('R').value / 100; S.t = +$('t').value / 1000;
  EM.seg('mat', v => { S.mat = v; all(); });
  S.mat = document.querySelector('input[name="mat"]:checked').value;
  EM.toggle('tL', v => { S.lines = v; fm.draw(); });
  EM.toggle('tH', v => { S.heat = v; fm.draw(); });
  EM.toggle('tF', v => { S.force = v; fm.draw(); });
  const play = EM.player({ button: $('play'), frame() { fm.draw(); } });
  all();
})();
