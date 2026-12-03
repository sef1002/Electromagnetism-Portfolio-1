/* Shared core for every figure: colours, HiDPI canvases, play loop,
   drawing helpers, elliptic integrals and a contour tracer. */
const EM = (() => {
  'use strict';
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let C = {};
  const themeCbs = [];

  function readColors() {
    C = {
      paper: css('--paper'), plate: css('--plate'), ink: css('--ink'), muted: css('--muted'),
      dim: css('--dim'), rule: css('--rule'), ruleStrong: css('--rule-strong'),
      E: css('--E'), B: css('--B'), S: css('--S'), J: css('--J'),
      grid: css('--grid'), gridStrong: css('--grid-strong')
    };
    return C;
  }
  readColors();
  const mq = matchMedia('(prefers-color-scheme: dark)');
  (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(() => {
    readColors(); themeCbs.forEach(f => f());
  });

  const hex = c => {
    c = c.trim();
    if (c[0] === '#') {
      if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
      return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    }
    const m = c.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0];
  };
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return x.map((v, i) => v + (y[i] - v) * t); };
  const rgba = (c, a) => { const x = Array.isArray(c) ? c : hex(c); return `rgba(${x[0] | 0},${x[1] | 0},${x[2] | 0},${a})`; };

  /* ---- HiDPI canvas ---- */
  function figure(canvas, draw) {
    const f = { canvas, w: 0, h: 0, dpr: 1, ctx: canvas.getContext('2d') };
    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return false;
      if (w !== f.w || h !== f.h || dpr !== f.dpr) {
        f.w = w; f.h = h; f.dpr = dpr;
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        if (f.onresize) f.onresize(w, h);
      }
      return true;
    }
    f.draw = () => {
      if (!size()) return;
      const ctx = f.ctx;
      ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
      ctx.clearRect(0, 0, f.w, f.h);
      draw(ctx, f.w, f.h, C, f);
    };
    new ResizeObserver(() => f.draw()).observe(canvas);
    themeCbs.push(() => f.draw());
    return f;
  }

  /* ---- play loop (shared by all figures on a page) ---- */
  function player(o) {
    const p = { t: 0, speed: o.speed || 1, playing: true, frame: o.frame };
    let last = performance.now();
    const btn = o.button;
    function label() { if (btn) { btn.textContent = p.playing ? 'Pause' : 'Play'; btn.setAttribute('aria-pressed', String(p.playing)); } }
    p.set = on => { p.playing = on; last = performance.now(); label(); if (!on) p.frame(p.t, 0); };
    p.step = () => { requestAnimationFrame(tick); };
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (p.playing && !document.hidden) { p.t += dt * p.speed; p.frame(p.t, dt); }
      requestAnimationFrame(tick);
    }
    if (btn) btn.addEventListener('click', () => p.set(!p.playing));
    addEventListener('keydown', e => {
      if (e.code === 'Space' && !/INPUT|BUTTON|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); p.set(!p.playing); }
    });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) p.playing = false;
    label();
    requestAnimationFrame(tick);
    return p;
  }

  /* ---- controls ---- */
  function range(input, o) {
    o = o || {};
    const out = o.out || document.getElementById(input.id + 'Out');
    const fmt = o.fmt || (v => String(v));
    const conv = o.conv || (v => v);          // slider value -> physical value
    function upd() {
      const mn = +input.min, mx = +input.max;
      input.style.setProperty('--pct', ((+input.value - mn) / (mx - mn) * 100) + '%');
      const v = conv(+input.value);
      if (out) out.textContent = fmt(v);
      return v;
    }
    input.addEventListener('input', () => { const v = upd(); if (o.on) o.on(v); });
    upd();
    return { get: () => conv(+input.value), set(v) { input.value = v; const x = upd(); if (o.on) o.on(x); }, refresh: upd };
  }
  function seg(name, on) {
    const els = [...document.querySelectorAll(`input[name="${name}"]`)];
    els.forEach(e => e.addEventListener('change', () => on(get())));
    function get() { const c = els.find(e => e.checked); return c ? c.value : null; }
    return { get, set(v) { els.forEach(e => e.checked = e.value === v); on(v); } };
  }
  function toggle(id, on) {
    const el = document.getElementById(id);
    el.addEventListener('change', () => on(el.checked));
    return { get: () => el.checked };
  }

  /* ---- formatting ---- */
  function si(v, unit, digits) {
    digits = digits == null ? 3 : digits;
    if (v === 0 || !isFinite(v)) return '0 ' + unit;
    const a = Math.abs(v);
    const P = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
    for (const [s, p] of P) if (a >= s * 0.9995) return Number((v / s).toPrecision(digits)) + ' ' + p + unit;
    return v.toExponential(2) + ' ' + unit;
  }

  /* ---- drawing ---- */
  function arrow(ctx, x1, y1, x2, y2, o) {
    o = o || {};
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 0.5) return;
    const hl = Math.min(o.head || 7, len * 0.6), hw = hl * 0.42, ux = dx / len, uy = dy / len;
    ctx.strokeStyle = ctx.fillStyle = o.color || '#000';
    ctx.lineWidth = o.w || 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * hl * 0.6, y2 - uy * hl * 0.6); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - ux * hl - uy * hw, y2 - uy * hl + ux * hw);
    ctx.lineTo(x2 - ux * hl + uy * hw, y2 - uy * hl - ux * hw);
    ctx.closePath(); ctx.fill();
  }
  function dot(ctx, x, y, r, color, w) {           // ⊙  out of the page
    ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w || 1.3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.3), 0, 6.2832); ctx.fill();
  }
  function cross(ctx, x, y, r, color, w) {         // ⊗  into the page
    ctx.strokeStyle = color; ctx.lineWidth = w || 1.3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
    const k = r * 0.68;
    ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke();
  }
  function text(ctx, s, x, y, o) {
    o = o || {};
    ctx.font = o.font || '12px system-ui, sans-serif';
    ctx.fillStyle = o.color || C.muted; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
    ctx.fillText(s, x, y);
  }
  function chip(ctx, s, x, y, color) {              // small label with paper backing
    ctx.font = '12px system-ui, sans-serif';
    const w = ctx.measureText(s).width + 10;
    ctx.fillStyle = rgba(C.plate, 0.88); ctx.fillRect(x - 3, y - 14, w, 19);
    ctx.fillStyle = color || C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x + 2, y);
  }

  /* ---- special functions ---- */
  function ellipKE(m) {                            // complete elliptic integrals, parameter m = k^2
    m = Math.min(m, 1 - 1e-14);
    let a = 1, b = Math.sqrt(1 - m), s = 0.5 * m, p = 0.5;
    for (let i = 0; i < 24; i++) {
      const an = (a + b) / 2, cn = (a - b) / 2;
      b = Math.sqrt(a * b); a = an; p *= 2; s += p * cn * cn;
      if (Math.abs(cn) < 1e-16) break;
    }
    const K = Math.PI / (2 * a);
    return [K, K * (1 - s)];
  }

  /* ---- contours: marching squares with many levels per cell ----
     vals[j*nx+i] sampled at (x0+i*dx, y0+j*dy); levels are k*delta.     */
  function contours(vals, nx, ny, x0, y0, dx, dy, delta, emit, kmax) {
    kmax = kmax || 60;
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const v00 = vals[j * nx + i], v10 = vals[j * nx + i + 1], v11 = vals[(j + 1) * nx + i + 1], v01 = vals[(j + 1) * nx + i];
      const lo = Math.min(v00, v10, v11, v01), hi = Math.max(v00, v10, v11, v01);
      if (!isFinite(lo + hi)) continue;
      let k0 = Math.ceil(lo / delta), k1 = Math.floor(hi / delta);
      if (k1 - k0 > kmax) continue;
      for (let k = k0; k <= k1; k++) {
        const L = k * delta, pts = [];
        const X = x0 + i * dx, Y = y0 + j * dy;
        // edges: bottom (00-10), right (10-11), top (01-11), left (00-01)
        if ((v00 < L) !== (v10 < L)) pts.push([X + dx * (L - v00) / (v10 - v00), Y, 0]);
        if ((v10 < L) !== (v11 < L)) pts.push([X + dx, Y + dy * (L - v10) / (v11 - v10), 1]);
        if ((v01 < L) !== (v11 < L)) pts.push([X + dx * (L - v01) / (v11 - v01), Y + dy, 2]);
        if ((v00 < L) !== (v01 < L)) pts.push([X, Y + dy * (L - v00) / (v01 - v00), 3]);
        if (pts.length === 2) emit(k, pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
        else if (pts.length === 4) {
          const c = (v00 + v10 + v11 + v01) / 4;
          const sep = (c < L) === (v00 < L);
          if (sep) { emit(k, pts[0][0], pts[0][1], pts[3][0], pts[3][1]); emit(k, pts[1][0], pts[1][1], pts[2][0], pts[2][1]); }
          else { emit(k, pts[0][0], pts[0][1], pts[1][0], pts[1][1]); emit(k, pts[2][0], pts[2][1], pts[3][0], pts[3][1]); }
        }
      }
    }
  }

  return { colors: () => C, readColors, onTheme: f => themeCbs.push(f), hex, mix, rgba, figure, player, range, seg, toggle, si, arrow, dot, cross, text, chip, ellipKE, contours };
})();
