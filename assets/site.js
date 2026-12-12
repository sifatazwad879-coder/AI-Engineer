
(() => {
  /* ---------- dotted planet ---------- */
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const nameEl = document.querySelector('.hero-name');
  const spacer = document.querySelector('.planet-space');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BG = getComputedStyle(document.documentElement).getPropertyValue('--night').trim() || '#06080c';
  const CS = getComputedStyle(document.documentElement), cv = (n, d) => CS.getPropertyValue(n).trim() || d;
  const ACC = cv('--mint-rgb', '94,234,212'), ICE = cv('--ice-rgb', '191,214,255'), GLOW = cv('--glow-rgb', '120,160,255');
  const STAR = `rgb(${ICE.split(',').map((v) => Math.round(+v + (255 - v) * .35)).join(',')})`;

  let W = 0, H = 0, R = 220, cx = 0, cy = 0, stars = [], running = false, visible = true, raf = 0;
  const layer = document.createElement('canvas'), lctx = layer.getContext('2d');

  // points on a sphere (Fibonacci lattice) + a fixed "land" texture from value noise
  const N = 8200, P = new Float32Array(N * 3), land = new Uint8Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
    P[i * 3] = Math.cos(th) * r; P[i * 3 + 1] = y; P[i * 3 + 2] = Math.sin(th) * r;
  }
  const hash = (x, y, z) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const noise = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = smooth(x - xi), v = smooth(y - yi), w = smooth(z - zi);
    const c = (a, b, d) => hash(xi + a, yi + b, zi + d);
    return lerp(lerp(lerp(c(0,0,0), c(1,0,0), u), lerp(c(0,1,0), c(1,1,0), u), v),
                lerp(lerp(c(0,0,1), c(1,0,1), u), lerp(c(0,1,1), c(1,1,1), u), v), w);
  };
  const vals = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = P[i*3] * 1.6 + 7, y = P[i*3+1] * 1.6 + 7, z = P[i*3+2] * 1.6 + 7;
    vals[i] = noise(x, y, z) * .62 + noise(x*2.3, y*2.3, z*2.3) * .28 + noise(x*5, y*5, z*5) * .1;
  }
  const thr = Float32Array.from(vals).sort()[Math.floor(N * 0.56)];
  for (let i = 0; i < N; i++) land[i] = vals[i] > thr ? 1 : 0;

  function makeStars() {
    const count = Math.round((W * H) / 7000);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * W, y: Math.random() * H, s: Math.random() < .85 ? 1 : 1.8,
      a: .25 + Math.random() * .55, sp: .5 + Math.random() * 1.5, ph: Math.random() * 6.28,
    }));
  }

  function layout() {
    W = hero.clientWidth;
    R = Math.max(118, Math.min(236, W * 0.33));
    spacer.style.height = Math.round(R * 1.42) + 'px';
    H = hero.offsetHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layer.width = canvas.width; layer.height = canvas.height; lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hr = hero.getBoundingClientRect(), nr = nameEl.getBoundingClientRect();
    cx = W / 2; cy = (nr.top - hr.top) + nr.height * 0.5 - R * 0.42;
    makeStars();
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      ctx.globalAlpha = reduce ? s.a : s.a * (0.6 + 0.4 * Math.sin(t * s.sp + s.ph));
      ctx.fillStyle = STAR; ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // orbit: an ellipse around the planet; its upper half passes behind
    const orx = R * 1.55, ory = R * 0.34, rot = -0.3, ox = cx + R * 0.04, oy = cy + R * 0.16;
    const orbitAt = (a) => { const x = Math.cos(a) * orx, y = Math.sin(a) * ory;
      return [ox + x * Math.cos(rot) - y * Math.sin(rot), oy + x * Math.sin(rot) + y * Math.cos(rot)]; };
    const sat = reduce ? 0.6 : (t * 0.28) % (Math.PI * 2);
    const satFront = Math.sin(sat) > 0;
    const strokeOrbit = (a0, a1) => {
      ctx.save(); ctx.setLineDash([2, 6]); ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${ICE},.32)`;
      ctx.beginPath(); ctx.ellipse(ox, oy, orx, ory, rot, a0, a1); ctx.stroke(); ctx.restore();
    };
    const drawSat = () => { const [sx, sy] = orbitAt(sat);
      ctx.fillStyle = `rgba(${ACC},.25)`; ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = `rgb(${ACC})`; ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3); };
    strokeOrbit(Math.PI, Math.PI * 2);
    if (!satFront) drawSat();

    // the planet is drawn on its own layer, then its lower part dissolves into the sky
    const L = lctx, fadeStart = cy + R * 0.1, fadeLen = R * 0.75, cutoff = fadeStart + fadeLen;
    L.clearRect(0, 0, W, H);
    const g = L.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.45);
    g.addColorStop(0, `rgba(${GLOW},.2)`); g.addColorStop(1, `rgba(${GLOW},0)`);
    L.fillStyle = g; L.beginPath(); L.arc(cx, cy, R * 1.45, 0, Math.PI * 2); L.fill();
    L.fillStyle = BG; L.beginPath(); L.arc(cx, cy, R + 1, 0, Math.PI * 2); L.fill(); // hides stars and the back of the orbit

    const spin = reduce ? 0.9 : t * 0.09, tilt = 0.36;
    const ca = Math.cos(spin), sa = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
    const Lx = -0.52, Ly = 0.56, Lz = 0.64; // light from upper left, in front
    const k = R / 236;
    L.fillStyle = `rgb(${ICE})`;
    for (let i = 0; i < N; i++) {
      const x0 = P[i*3], y0 = P[i*3+1], z0 = P[i*3+2];
      const x1 = x0 * ca + z0 * sa, z1 = -x0 * sa + z0 * ca;
      const y2 = y0 * ct - z1 * st, z2 = y0 * st + z1 * ct;
      if (z2 < 0.03) continue;
      const sx = cx + x1 * R, sy = cy - y2 * R;
      if (sy > cutoff) continue;
      const lam = Math.max(0, x1 * Lx + y2 * Ly + z2 * Lz);
      let a, size;
      if (land[i]) { a = 0.16 + 0.84 * lam; size = (1.3 + 1.1 * z2) * k; }
      else { a = 0.04 + 0.18 * lam; size = (0.9 + 0.4 * z2) * k; }
      if (a < 0.02) continue;
      L.globalAlpha = a; L.fillRect(sx - size / 2, sy - size / 2, size, size);
    }
    L.globalAlpha = 1;
    L.strokeStyle = `rgba(${ICE},.28)`; L.lineWidth = 1; // thin limb on the dark side
    L.beginPath(); L.arc(cx, cy, R + 0.5, -1.45, 0.55); L.stroke();

    const fade = L.createLinearGradient(0, fadeStart, 0, cutoff);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    L.globalCompositeOperation = 'destination-in'; L.fillStyle = fade; L.fillRect(0, 0, W, H);
    L.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, 0, 0, W, H);

    strokeOrbit(0, Math.PI);
    if (satFront) drawSat();
  }

  const loop = (now) => { draw(now / 1000); raf = requestAnimationFrame(loop); };
  function start() { if (running || reduce || !visible || document.hidden) return; running = true; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function refresh() { layout(); draw(performance.now() / 1000); }

  refresh();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  new ResizeObserver(() => refresh()).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();

  /* ---------- dock: highlight the section in view ---------- */
  const links = [...document.querySelectorAll('.dock-links a')];
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((l) => { l.classList.remove('on'); l.removeAttribute('aria-current'); });
      const a = byId.get(e.target.id);
      if (a) { a.classList.add('on'); a.setAttribute('aria-current', 'true'); }
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach((el) => spy.observe(el));

  /* ---------- hide CV/resume buttons if a PDF is missing from the host ---------- */
  const pdfLinks = [...document.querySelectorAll('a[href$=".pdf"]')];
  [...new Set(pdfLinks.map((a) => a.getAttribute('href')))].forEach((file) => {
    fetch(file, { method: 'HEAD' })
      .then((r) => { if (!r.ok) throw new Error('missing'); })
      .catch(() => pdfLinks.filter((a) => a.getAttribute('href') === file).forEach((a) => { a.hidden = true; }));
  });

  /* ---------- copy buttons ---------- */
  document.querySelectorAll('.copy').forEach((btn) => {
    btn.addEventListener('click', () => {
      const reset = () => setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
      const selectIt = () => {
        const el = document.getElementById(btn.dataset.target); const r = document.createRange();
        r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        btn.textContent = 'Selected'; reset();
      };
      try {
        navigator.clipboard.writeText(btn.dataset.copy).then(() => { btn.textContent = 'Copied'; reset(); }, selectIt);
      } catch (err) { selectIt(); }
    });
  });
})();
