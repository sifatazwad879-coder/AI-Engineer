(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));

  /* ---------- dotted planet (home hero) ---------- */
  const canvas = document.getElementById('sky');
  if (canvas) planet(canvas);

  function planet(canvas) {
    const hero = canvas.closest('.hero');
    const ctx = canvas.getContext('2d');
    const nameEl = hero.querySelector('.hero-name');
    const spacer = hero.querySelector('.planet-space');
    const CS = getComputedStyle(document.documentElement), cv = (n, d) => CS.getPropertyValue(n).trim() || d;
    const BG = cv('--night', '#0b0f17');
    const ACC = cv('--mint-rgb', '94,234,212'), ICE = cv('--ice-rgb', '191,214,255'), GLOW = cv('--glow-rgb', '122,160,255');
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
    const start = () => { if (running || reduce || !visible || document.hidden) return; running = true; raf = requestAnimationFrame(loop); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    const refresh = () => { layout(); draw(performance.now() / 1000); };

    refresh();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
    new ResizeObserver(() => refresh()).observe(hero);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    start();
  }

  /* ---------- dock: on the home page, mark Contact while it is in view ---------- */
  const homeLink = document.querySelector('.dock-links [data-home]');
  const contactLink = document.querySelector('.dock-links [data-contact]');
  const contact = document.getElementById('contact');
  if (homeLink && contactLink && contact) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { homeLink.removeAttribute('aria-current'); contactLink.setAttribute('aria-current', 'location'); }
      else { contactLink.removeAttribute('aria-current'); homeLink.setAttribute('aria-current', 'page'); }
    }, { rootMargin: '-40% 0px -40% 0px' }).observe(contact);
  }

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

  /* ---------- Ask my CV: live cosine search over pre-embedded chunks ---------- */
  const app = document.getElementById('ask-app');
  if (app && window.RAG_DATA) askMyCV(app, window.RAG_DATA);

  function askMyCV(app, D) {
    const decode = (b64) => {
      const bin = atob(b64), v = new Float32Array(bin.length);
      let n = 0;
      for (let i = 0; i < bin.length; i++) { let x = bin.charCodeAt(i); if (x > 127) x -= 256; v[i] = x / 127; n += v[i] * v[i]; }
      n = Math.sqrt(n) || 1;
      for (let i = 0; i < v.length; i++) v[i] /= n; // re-normalise after int8 rounding
      return v;
    };
    const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
    const chunks = D.chunks.map((c) => ({ ...c, vec: decode(c.v) }));
    const questions = D.questions.map((q) => ({ ...q, vec: decode(q.v) }));

    const qBox = app.querySelector('.ask-qs');
    const steps = [...app.querySelectorAll('.step')];
    const hitsEl = app.querySelector('#hits');
    const answerEl = app.querySelector('#answer');
    const traceEl = app.querySelector('#trace');
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    let runId = 0;

    const buttons = questions.map((q) => {
      const b = el('button', 'q', q.q); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => run(q, b));
      qBox.append(b);
      return b;
    });

    const trace = (label, text) => {
      const line = el('span'); line.append(el('b', null, label + ' '), document.createTextNode(text)); line.append(el('br'));
      traceEl.append(line);
    };
    const fmt = (x) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(3);

    async function run(q, btn) {
      const id = ++runId;
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      steps.forEach((s) => s.classList.remove('on'));
      traceEl.textContent = '';
      hitsEl.textContent = '';
      answerEl.textContent = 'Running…';
      answerEl.className = 'answer idle';
      answerEl.setAttribute('aria-busy', 'true');
      const stale = () => id !== runId;

      steps[0].classList.add('on'); trace('load', 'Azwad_Sifat_CV_AI_Engineer.pdf, 2 pages');
      await wait(260); if (stale()) return;
      steps[1].classList.add('on'); trace('chunk', `${chunks.length} chunks, split by CV section`);
      await wait(260); if (stale()) return;
      steps[2].classList.add('on');
      trace('embed', `"${q.q}" → [${[...q.vec.slice(0, 4)].map(fmt).join(', ')}, …] ${D.dims} dims, ${D.model}`);
      await wait(320); if (stale()) return;
      steps[3].classList.add('on');
      trace('store', `${chunks.length} vectors, cosine, ids like md5:${chunks[0].md5.slice(0, 10)}…`);
      await wait(260); if (stale()) return;

      const ranked = chunks.map((c) => ({ c, s: dot(q.vec, c.vec) })).sort((a, b) => b.s - a.s).slice(0, D.k);
      steps[4].classList.add('on');
      trace('retrieve', `top ${D.k}: ` + ranked.map((r) => `${r.c.id} ${r.s.toFixed(3)}`).join(', '));

      // which retrieved chunks does the answer cite?
      const citedIds = q.a ? [...q.a.matchAll(/\{([\w-]+)\}/g)].map((m) => m[1]) : [];
      const rankOf = new Map(ranked.map((r, i) => [r.c.id, i + 1]));
      const hitEls = ranked.map((r, i) => {
        const cited = citedIds.includes(r.c.id), low = r.s < D.threshold;
        const li = el('li', 'hit' + (cited ? ' cited' : low ? ' low' : ' unused'));
        li.id = 'hit-' + (i + 1);
        const top = el('div', 'hit-top');
        top.append(el('span', 'hit-n', `[${i + 1}]`), el('span', 'hit-t', r.c.title), el('span', 'hit-s', r.s.toFixed(3)));
        const bar = el('div', 'hit-bar'); const fill = el('i'); const mark = el('u');
        mark.title = `Threshold ${D.threshold}`; bar.append(fill, mark);
        const meta = el('p', 'hit-meta', `${r.c.src}. ` + (cited ? 'Cited in the answer.' : low ? `Below ${D.threshold.toFixed(2)}, not used.` : 'Retrieved, but not needed for the answer.'));
        li.append(top, bar, el('p', null, r.c.text), meta);
        hitsEl.append(li);
        requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = Math.max(2, Math.min(100, (r.s / 0.8) * 100)) + '%'; }));
        mark.style.left = (D.threshold / 0.8) * 100 + '%';
        return li;
      });
      await wait(420); if (stale()) return;

      steps[5].classList.add('on');
      answerEl.textContent = '';
      answerEl.className = 'answer';
      if (!q.a) {
        trace('answer', `no chunk above ${D.threshold.toFixed(2)}, refusing to guess`);
        const none = el('span', 'none', 'My CV doesn’t cover that, so I won’t guess. ');
        answerEl.append(none, document.createTextNode('No chunk scored above ' + D.threshold.toFixed(2) + '. Ask me directly at '));
        const a = el('a', 'link', 'sifatazwad789@gmail.com'); a.href = 'mailto:sifatazwad789@gmail.com';
        answerEl.append(a, document.createTextNode('.'));
        answerEl.removeAttribute('aria-busy');
        return;
      }
      trace('answer', `streaming, citing ${[...new Set(citedIds)].map((c) => '[' + rankOf.get(c) + ']').join(' ')}`);
      // stream word by word, turning {id} into a citation button
      const parts = q.a.split(/(\{[\w-]+\})/).flatMap((seg) => (/^\{[\w-]+\}$/.test(seg) ? [seg] : seg.split(/(?<=\s)/))).filter(Boolean);
      for (const p of parts) {
        if (stale()) return;
        const m = p.match(/^\{([\w-]+)\}$/);
        if (m) {
          const n = rankOf.get(m[1]);
          if (!n) continue;
          const c = el('button', 'cite', `[${n}]`); c.type = 'button';
          c.setAttribute('aria-label', `Source ${n}: ${ranked[n - 1].c.title}`);
          const light = (on) => hitEls[n - 1].classList.toggle('lit', on);
          c.addEventListener('mouseenter', () => light(true)); c.addEventListener('mouseleave', () => light(false));
          c.addEventListener('focus', () => light(true)); c.addEventListener('blur', () => light(false));
          c.addEventListener('click', () => hitEls[n - 1].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }));
          answerEl.append(c);
        } else {
          answerEl.append(document.createTextNode(p));
        }
        if (!reduce) await wait(26);
      }
      answerEl.removeAttribute('aria-busy');
    }
  }

  /* ---------- builds page: filter by layer ---------- */
  const filters = [...document.querySelectorAll('.filter')];
  const builds = [...document.querySelectorAll('.build')];
  const countEl = document.getElementById('count');
  if (filters.length && builds.length) {
    const names = { all: 'all layers', llm: 'LLM apps', retrieval: 'retrieval', agents: 'agents', orchestration: 'orchestration' };
    const apply = (key, write) => {
      filters.forEach((f) => f.setAttribute('aria-pressed', String(f.dataset.filter === key)));
      let n = 0;
      builds.forEach((b) => { const show = key === 'all' || b.dataset.layer === key; b.hidden = !show; if (show) n++; });
      if (countEl) countEl.textContent = key === 'all' ? `Showing all ${n} builds.` : `Showing ${n} of ${builds.length} builds: ${names[key]}.`;
      if (write) history.replaceState(null, '', key === 'all' ? location.pathname : '#' + key);
    };
    filters.forEach((f) => f.addEventListener('click', () => apply(f.dataset.filter, true)));
    const fromHash = () => { const h = location.hash.slice(1); apply(h in names ? h : 'all', false); };
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  /* ---------- learning page: play a course video in place ---------- */
  document.querySelectorAll('button.yt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.id}?autoplay=1&rel=0`;
      f.title = btn.dataset.title || 'YouTube video';
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      f.allowFullscreen = true;
      btn.replaceWith(f);
      f.focus();
    });
  });
})();
