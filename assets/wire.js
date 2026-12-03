/* Figure: energy flow into a current-carrying wire.
   E along the axis (Ohm: E = J/σ), B_φ from Ampère, S = E×B/μ0 points inward. */
(() => {
  'use strict';
  const MU0 = 4e-7 * Math.PI, L = 1;                        // 1 m of wire
  const MAT = { cu: 5.96e7, al: 3.77e7, ni: 9.09e5 };
  const S = { I: 10, a: 1e-3, mat: 'cu' };

  function phys() {
    const sig = MAT[S.mat], A = Math.PI * S.a * S.a;
    const E = S.I / (sig * A), Ba = MU0 * S.I / (2 * Math.PI * S.a);
    const Sa = E * Ba / MU0, R = L / (sig * A);
    return { sig, A, E, Ba, Sa, R, P: Sa * 2 * Math.PI * S.a * L, P2: S.I * S.I * R };
  }
  // relative S(r)/S(a): inside ∝ r, outside ∝ 1/r
  const sRel = r => r < 1 ? r : 1 / r;
  const bRel = r => r < 1 ? r : 1 / r;

  const $ = id => document.getElementById(id);
  const parts = [];
  for (let i = 0; i < 80; i++) parts.push({ r: 0.2 + Math.random() * 4.2, th: Math.random() * 6.283 });

  /* ---------- Figure 1: cross-section ---------- */
  const fx = EM.figure($('fx'), (ctx, w, h, C) => {
    const cx = w / 2, cy = h / 2, sc = Math.min(w, h) / 2 * 0.94 / 4.6;   // px per radius a
    const P = (r, th) => [cx + r * sc * Math.cos(th), cy - r * sc * Math.sin(th)];

    // faint reference rings
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    for (let r = 1; r <= 4; r++) { ctx.beginPath(); ctx.arc(cx, cy, r * sc, 0, 6.2832); ctx.stroke(); }

    // conductor
    ctx.fillStyle = EM.rgba(C.J, 0.09); ctx.beginPath(); ctx.arc(cx, cy, sc, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.stroke();

    // E and J out of the page inside the wire
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const x = (i + (j & 1) * 0.5) * 0.3, y = j * 0.26;
      if (Math.hypot(x, y) < 0.9) EM.dot(ctx, cx + x * sc, cy - y * sc, 3.2, C.E, 1);
    }

    // B_φ field lines (counter-clockwise)
    const rings = [0.45, 0.8, 1.4, 2.0, 2.8, 3.7, 4.5];
    rings.forEach((r, k) => {
      const a = 0.28 + 0.62 * Math.min(1, bRel(r));
      ctx.strokeStyle = EM.rgba(C.B, a); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, r * sc, 0, 6.2832); ctx.stroke();
      for (const th0 of [0.6, 3.74]) {
        const [x, y] = P(r, th0), tx = -Math.sin(th0), ty = -Math.cos(th0);
        EM.arrow(ctx, x - tx * 3, y - ty * 3, x + tx * 4, y + ty * 4, { color: EM.rgba(C.B, Math.min(1, a + 0.15)), w: 1.4, head: 8 });
      }
    });

    // S arrows pointing inward, length ∝ |S|
    const arr = [[0.35, 8], [0.7, 10], [1.25, 12], [1.7, 12], [2.3, 12], [3.1, 12], [4.0, 12]];
    const Lmax = sc * 0.62;
    arr.forEach(([r, n], k) => {
      const len = Lmax * sRel(r);
      for (let i = 0; i < n; i++) {
        const th = (i + (k % 2) * 0.5) / n * 6.2832 + 0.26;
        const [x1, y1] = P(r + len / sc / 2, th), [x2, y2] = P(r - len / sc / 2, th);
        EM.arrow(ctx, x1, y1, x2, y2, { color: C.S, w: 2.2, head: 7 });
      }
    });

    // moving energy "packets"
    ctx.fillStyle = EM.rgba(C.S, 0.95);
    parts.forEach(p => { const [x, y] = P(p.r, p.th); ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 6.2832); ctx.fill(); });

    EM.chip(ctx, 'wire, radius a', cx + sc * 0.72, cy - sc * 0.78, C.muted);
    EM.chip(ctx, 'E, J out of page ⊙', 12, 22, C.E);
    EM.chip(ctx, 'B circles the wire', 12, 42, C.B);
    EM.chip(ctx, 'S points inward', 12, 62, C.S);
  });

  /* ---------- Figure 2: side view ---------- */
  const fs = EM.figure($('fs'), (ctx, w, h, C) => {
    const p = phys(), cy = h / 2, hw = h * 0.1, x0 = w * 0.07, x1 = w * 0.93;
    ctx.fillStyle = EM.rgba(C.S, 0.1 + 0.05); ctx.fillRect(x0, cy - hw, x1 - x0, 2 * hw);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.strokeRect(x0, cy - hw, x1 - x0, 2 * hw);
    EM.text(ctx, 'wire (length L)', x0 + 8, cy + 4, { color: C.muted });

    // E along the wire (inside and just outside)
    const nE = Math.max(3, Math.floor((x1 - x0) / 150));
    for (let i = 0; i < nE; i++) {
      const xm = x0 + (i + 0.5) * (x1 - x0) / nE;
      for (const [dy, al] of [[-0.45 * hw, 1], [0.45 * hw, 1], [-1.7 * hw, 0.5], [1.7 * hw, 0.5]]) {
        EM.arrow(ctx, xm - 28, cy + dy, xm + 28, cy + dy, { color: EM.rgba(C.E, al), w: 1.8, head: 8 });
      }
    }
    // B above (⊙) and below (⊗)
    const nB = Math.max(5, Math.floor((x1 - x0) / 90));
    for (let i = 0; i < nB; i++) {
      const xm = x0 + (i + 0.5) * (x1 - x0) / nB;
      EM.dot(ctx, xm, cy - h * 0.28, 6, C.B, 1.5);
      EM.cross(ctx, xm, cy + h * 0.28, 6, C.B, 1.5);
    }
    // S into the wire from both sides
    const frac = Math.max(0.15, Math.min(1, (Math.log10(Math.max(p.Sa, 1e-3)) + 3) / 10));
    const len = h * (0.04 + 0.1 * frac);
    for (let i = 0; i < nB; i++) {
      const xm = x0 + (i + 0.5) * (x1 - x0) / nB + (x1 - x0) / nB * 0.5 * 0;
      EM.arrow(ctx, xm, cy - hw - 4 - len, xm, cy - hw - 4, { color: C.S, w: 2.8, head: 9 });
      EM.arrow(ctx, xm, cy + hw + 4 + len, xm, cy + hw + 4, { color: C.S, w: 2.8, head: 9 });
    }
    EM.chip(ctx, 'I →', x0 - 2, cy - hw - 10, C.J);
    EM.chip(ctx, 'B ⊙ above', x0 - 2, cy - h * 0.28 - 14, C.B);
    EM.chip(ctx, 'B ⊗ below', x0 - 2, cy + h * 0.28 + 24, C.B);
    EM.chip(ctx, 'E uniform along the wire', w - 190, 22, C.E);
    EM.chip(ctx, 'S enters through the whole surface', w - 238, h - 14, C.S);
  });

  /* ---------- readouts ---------- */
  function readouts() {
    const p = phys();
    $('rE').textContent = EM.si(p.E, 'V/m');
    $('rB').textContent = EM.si(p.Ba, 'T');
    $('rS').textContent = EM.si(p.Sa, 'W/m²');
    $('rP').textContent = EM.si(p.P, 'W');
    $('rI2R').textContent = EM.si(p.P2, 'W');
    $('rRatio').textContent = (p.P / p.P2).toFixed(4);
    $('rR').textContent = EM.si(p.R, 'Ω');
  }
  function redraw() { readouts(); fx.draw(); fs.draw(); }

  EM.range($('I'), { fmt: v => v.toFixed(1) + ' A', on: v => { S.I = v; redraw(); } });
  EM.range($('rad'), { fmt: v => v.toFixed(1) + ' mm', conv: v => v, on: v => { S.a = v * 1e-3; redraw(); } });
  S.I = +$('I').value; S.a = +$('rad').value * 1e-3;
  EM.seg('mat', v => { S.mat = v; redraw(); });
  S.mat = document.querySelector('input[name="mat"]:checked').value;

  const speed = EM.range($('spd'), { fmt: v => v.toFixed(1) + '×' });
  const play = EM.player({
    button: $('play'),
    frame(t, dt) {
      const v = speed.get() * 0.55;
      parts.forEach(p => {
        p.r -= dt * v * sRel(p.r) * 1.0;
        if (p.r < 0.05) { p.r = 4.5; p.th = Math.random() * 6.283; }
      });
      fx.draw();
    }
  });
  redraw();
})();
