/* Figure: charging a parallel-plate capacitor.
   E_z = -V/d in the gap, B_φ from the displacement current, S radial.
   Checks: ∮S·dA = V·I = dU/dt, with U = ½CV². */
(() => {
  'use strict';
  const MU0 = 4e-7 * Math.PI, EPS0 = 8.8541878128e-12, TP = 8;       // period in units of τ
  const S = { R: 0.03, d: 1e-3, V0: 10, Rs: 100, mode: 'rc' };
  const $ = id => document.getElementById(id);

  const cap = () => EPS0 * Math.PI * S.R * S.R / S.d;
  const tau = () => S.Rs * cap();

  // V(t) and dV/dtn (tn = t/τ), source either a square wave through Rs or a sine
  function src(tn) {
    const ph = ((tn % TP) + TP) % TP;
    if (S.mode === 'ac') {
      const w = 2 * Math.PI / TP;
      return [S.V0 * Math.sin(w * ph), S.V0 * w * Math.cos(w * ph)];
    }
    if (ph < TP / 2) return [S.V0 * (1 - Math.exp(-ph)), S.V0 * Math.exp(-ph)];
    const p2 = ph - TP / 2; return [S.V0 * Math.exp(-p2), -S.V0 * Math.exp(-p2)];
  }
  function state(tn) {
    const [V, dVn] = src(tn), dV = dVn / tau(), d = S.d, R = S.R;
    const Ez = -V / d, dEz = -dV / d;
    const Bphi = r => MU0 * EPS0 * (r < R ? r / 2 : R * R / (2 * r)) * dEz;   // gap field
    const Sr = r => -(Ez * Bphi(r)) / MU0;                                     // (E×B)_r
    const flux = Sr(R) * 2 * Math.PI * R * d;                                   // ∮S·dA (signed, +outward)
    const I = cap() * dV, U = 0.5 * cap() * V * V;
    return { V, dV, Ez, Bphi, Sr, flux, I, U, P: V * I };
  }
  const dUdt = tn => { const h = 1e-4, a = state(tn - h).U, b = state(tn + h).U; return (b - a) / (2 * h * tau()); };

  // scan one cycle for normalisation
  const norm = { B: 1, S: 1, I: 1, P: 1 };
  function renorm() {
    norm.B = norm.S = norm.I = norm.P = 1e-30;
    for (let k = 0; k < 400; k++) {
      const s = state(k / 400 * TP);
      norm.B = Math.max(norm.B, Math.abs(s.Bphi(S.R)));
      norm.S = Math.max(norm.S, Math.abs(s.Sr(S.R)));
      norm.I = Math.max(norm.I, Math.abs(s.I));
      norm.P = Math.max(norm.P, Math.abs(s.P));
    }
  }

  let tn = 0;

  /* ---------- Figure 1: cut through the axis ---------- */
  const fg = EM.figure($('fg'), (ctx, w, h, C) => {
    const cx = w / 2, cy = h / 2, Rpx = Math.min(w * 0.30, h * 0.7), gp = h * 0.27, th = 9;
    const st = state(tn), pos = st.V >= 0;
    const top = cy - gp / 2, bot = cy + gp / 2;

    // field-region tint
    ctx.fillStyle = EM.rgba(C.S, 0.06); ctx.fillRect(cx - Rpx, top, 2 * Rpx, gp);
    // plates and leads
    ctx.fillStyle = EM.rgba(C.ink, 0.82);
    ctx.fillRect(cx - Rpx, top - th, 2 * Rpx, th); ctx.fillRect(cx - Rpx, bot, 2 * Rpx, th);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, top - th); ctx.lineTo(cx, 20); ctx.moveTo(cx, bot + th); ctx.lineTo(cx, h - 20); ctx.stroke();
    // axis
    ctx.setLineDash([3, 5]); ctx.strokeStyle = C.gridStrong; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, bot); ctx.stroke(); ctx.setLineDash([]);

    // charge signs
    const q = Math.min(1, Math.abs(st.V) / S.V0);
    ctx.font = '13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = EM.rgba(C.E, 0.25 + 0.7 * q);
    for (let i = -4; i <= 4; i++) {
      ctx.fillText(pos ? '+' : '−', cx + i * Rpx / 4.4, top - 1);
      ctx.fillText(pos ? '−' : '+', cx + i * Rpx / 4.4, bot + 11);
    }
    // current on the leads
    const Ia = st.I / norm.I;
    if (Math.abs(Ia) > 0.02) {
      const L = 22 * Math.min(1, Math.abs(Ia) * 1.4 + 0.25), dir = Math.sign(st.I);   // I>0 flows into the top plate (down)
      EM.arrow(ctx, cx + 14, 46 - dir * L / 2 + (dir < 0 ? 0 : 0), cx + 14, 46 + dir * L / 2, { color: C.J, w: 2.4, head: 9 });
      EM.arrow(ctx, cx + 14, h - 50 - dir * L / 2, cx + 14, h - 50 + dir * L / 2, { color: C.J, w: 2.4, head: 9 });
    }
    EM.chip(ctx, 'I', cx + 24, 52, C.J);

    // E arrows (columns between the B columns)
    const Eq = st.Ez / (S.V0 / S.d);                 // -1..1, negative = downward
    if (Math.abs(Eq) > 0.02) for (let k = -4; k < 4; k++) {
      const x = cx + (k + 0.5) / 4 * Rpx * 0.96, L = (gp - 14) * Math.min(1, Math.abs(Eq));
      const dir = Eq < 0 ? 1 : -1;
      EM.arrow(ctx, x, cy - dir * L / 2, x, cy + dir * L / 2, { color: C.E, w: 2, head: 8 });
    }
    // B_φ glyphs at mid-gap, inside and just outside the rim
    const bmax = norm.B;
    for (const f of [-1.45, -1.2, -1, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 1, 1.2, 1.45]) {
      const r = Math.abs(f) * S.R, B = st.Bphi(r), m = Math.abs(B) / bmax;
      if (m < 0.03) continue;
      const rad = 2.5 + 5.5 * Math.min(1, m), x = cx + f * Rpx;
      const into = (B > 0) === (f > 0);               // φ̂ points into the page at x>0
      (into ? EM.cross : EM.dot)(ctx, x, cy, rad, EM.rgba(C.B, 0.35 + 0.65 * Math.min(1, m * 1.2)), 1.5);
    }
    // S arrows (radial), length ∝ |S|
    const smax = norm.S;
    for (const f of [-0.9, -0.7, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.7, 0.9]) for (const yy of [cy - gp * 0.3, cy + gp * 0.3]) {
      const r = Math.abs(f) * S.R, sr = st.Sr(r), m = Math.abs(sr) / smax;
      if (m < 0.02) continue;
      const L = Rpx * 0.22 * Math.min(1, m * 1.15 + 0.1), inward = sr < 0, sgn = Math.sign(f) * (inward ? -1 : 1);
      const x = cx + f * Rpx;
      EM.arrow(ctx, x - sgn * L / 2, yy, x + sgn * L / 2, yy, { color: C.S, w: 2.4, head: 8 });
    }
    // rim marks
    ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * Rpx, top - 28); ctx.lineTo(cx + s * Rpx, bot + 28); ctx.stroke(); }
    ctx.setLineDash([]);
    EM.chip(ctx, 'plates (gap exaggerated)', cx - Rpx - 2, top - th - 8, C.muted);
    EM.chip(ctx, 'S in/out at the rim', cx + Rpx - 130, bot + th + 26, C.S);
    EM.chip(ctx, st.V >= 0 ? 'top plate +' : 'top plate −', 12, 22, C.E);
  });

  /* ---------- Figure 2: one cycle ---------- */
  const fp = EM.figure($('fp'), (ctx, w, h, C) => {
    const m = { l: 44, r: 14, t: 16, b: 30 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
    const X = t => m.l + t / TP * pw, Y = v => m.t + ph / 2 * (1 - v);
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    for (let k = 0; k <= TP; k++) { ctx.beginPath(); ctx.moveTo(X(k), m.t); ctx.lineTo(X(k), m.t + ph); ctx.stroke(); }
    ctx.strokeStyle = C.gridStrong; ctx.beginPath(); ctx.moveTo(m.l, Y(0)); ctx.lineTo(m.l + pw, Y(0)); ctx.stroke();
    for (let k = 0; k <= TP; k += 2) EM.text(ctx, String(k), X(k), h - 12, { align: 'center', font: '11px system-ui' });
    EM.text(ctx, 't / τ', m.l + pw, h - 1, { align: 'right', font: '11px system-ui' });
    EM.text(ctx, '+1', m.l - 6, Y(1) + 4, { align: 'right', font: '11px system-ui' });
    EM.text(ctx, '−1', m.l - 6, Y(-1) + 4, { align: 'right', font: '11px system-ui' });

    const N = 240, series = [];
    const curve = (fn, color, wd, dash) => {
      ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.setLineDash(dash || []); ctx.beginPath();
      for (let i = 0; i <= N; i++) { const t = i / N * TP, y = fn(t); i ? ctx.lineTo(X(t), Y(y)) : ctx.moveTo(X(t), Y(y)); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    curve(t => state(t).V / S.V0, EM.rgba(C.E, 0.9), 1.6);
    curve(t => state(t).I / norm.I, EM.rgba(C.J, 0.9), 1.6);
    curve(t => -state(t).flux / norm.P, C.S, 3.2);                 // inward flux = power in
    curve(t => dUdt(t) / norm.P, C.ink, 1.3, [2, 3]);
    // cursor
    const c = ((tn % TP) + TP) % TP;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(c), m.t); ctx.lineTo(X(c), m.t + ph); ctx.stroke();
    // legend
    let lx = m.l + 8;
    for (const [c2, s] of [[C.E, 'V'], [C.J, 'I'], [C.S, '−∮S·dA (power in)'], [C.ink, 'dU/dt (dotted)']]) {
      ctx.fillStyle = c2; ctx.fillRect(lx, 11, 14, 3); EM.text(ctx, s, lx + 19, 16, { font: '11px system-ui' });
      lx += 28 + ctx.measureText(s).width + 14;
    }
  });

  /* ---------- readouts ---------- */
  function readouts() {
    const s = state(tn), du = dUdt(tn);
    $('rC').textContent = EM.si(cap(), 'F'); $('rTau').textContent = 'τ = ' + EM.si(tau(), 's');
    $('rV').textContent = EM.si(s.V, 'V');
    $('rI').textContent = EM.si(s.I, 'A');
    $('rS').textContent = EM.si(-s.flux, 'W');
    $('rD').textContent = EM.si(du, 'W');
    $('rU').textContent = EM.si(s.U, 'J');
    $('rVI').textContent = 'V·I = ' + EM.si(s.P, 'W');
  }
  function all() { readouts(); fg.draw(); fp.draw(); }
  function geometry() { renorm(); all(); }

  EM.range($('R'), { fmt: v => v.toFixed(1) + ' cm', on: v => { S.R = v / 100; geometry(); } });
  EM.range($('d'), { fmt: v => v.toFixed(1) + ' mm', on: v => { S.d = v / 1000; geometry(); } });
  EM.range($('V0'), { fmt: v => v.toFixed(0) + ' V', on: v => { S.V0 = v; geometry(); } });
  EM.range($('Rs'), { fmt: v => v.toFixed(0) + ' Ω', on: v => { S.Rs = v; geometry(); } });
  S.R = +$('R').value / 100; S.d = +$('d').value / 1000; S.V0 = +$('V0').value; S.Rs = +$('Rs').value;
  EM.seg('mode', v => { S.mode = v; geometry(); });
  S.mode = document.querySelector('input[name="mode"]:checked').value;
  const speed = EM.range($('spd'), { fmt: v => v.toFixed(1) + ' τ/s' });

  // click the cycle plot to scrub
  $('fp').addEventListener('pointerdown', e => {
    const r = $('fp').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * $('fp').clientWidth;
    tn = Math.max(0, Math.min(TP, (x - 44) / ($('fp').clientWidth - 58) * TP)); play.set(false); all();
  });

  const play = EM.player({
    button: $('play'),
    frame() { all(); }
  });
  // advance our own clock from the player (units: τ)
  const origFrame = play.frame;
  play.frame = (t, dt) => { if (dt) tn += dt * speed.get(); origFrame(); };
  geometry();
})();
