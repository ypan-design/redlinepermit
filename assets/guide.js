/* Redline Permit city guides: search, the route drawing, and the koi that marks the step you are reading. */
(() => {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  document.documentElement.classList.add('js');
  /* ---------- search ---------- */
  const form = $('.find'), q = $('.find input'), res = $('.res'), norm = t => t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); let sel = 0, G = window.RP_PLACES || [];
  function paint() {
    const t = norm(q.value); res.hidden = !t; res.textContent = '';
    const hits = G.map(g => { const n = [g.n, g.f].map(norm), a = g.a.find(k => norm(k).startsWith(t)); return {g, a, w: n.some(k => k.startsWith(t)) ? 3 : n.some(k => (' ' + k).includes(' ' + t)) ? 2 : a ? 1 : 0}; }).filter(h => h.w).sort((x, y) => y.w - x.w).slice(0, 6);
    if (sel >= hits.length) sel = 0;
    hits.forEach((h, i) => { const a = document.createElement('a'), s = document.createElement('span'); a.href = '/permits/' + h.g.s + '/'; a.className = i === sel ? 'on' : ''; a.textContent = h.g.n; s.textContent = 'Plans go in by: ' + h.g.i; a.append(s); res.append(a); });
    if (!hits.length) { const p = document.createElement('p'), a = document.createElement('a'); a.href = 'mailto:hello@redlinepermit.com?subject=' + encodeURIComponent('City guide request: ' + q.value.trim()); a.textContent = 'Ask for it'; p.append('No guide for that place yet. ', a); res.append(p); }
  }
  if (form) {
    q.addEventListener('input', () => { sel = 0; paint(); }); q.addEventListener('focus', paint);
    q.addEventListener('keydown', e => { const n = $$('.res>a').length; if (n && /^Arrow(Down|Up)$/.test(e.key)) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; paint(); } if (e.key === 'Escape') res.hidden = true; });
    form.addEventListener('submit', e => { e.preventDefault(); const a = $$('.res>a')[sel]; if (a) a.click(); });
    document.addEventListener('pointerdown', e => { if (!form.contains(e.target)) res.hidden = true; });
  }
  /* ---------- directory filter ---------- */
  const df = $('.df'); if (df) df.addEventListener('input', () => { const t = norm(df.value).trim(); let any = false;
    $$('.dir section').forEach(s => { const head = norm($('h3', s).textContent).includes(t); let n = 0; $$('li', s).forEach(l => { const ok = !t || head || norm(l.textContent).includes(t); l.hidden = !ok; n += ok; }); s.hidden = !n; any = any || n; }); $('.dn').hidden = !!any; });
  /* ---------- fee cards: beside the i on a wide screen, a sheet from the bottom on a phone ---------- */
  let opener = null; $$('[popovertarget]').forEach(b => b.addEventListener('click', () => { if (!b.classList.contains('px')) opener = b; }));
  $$('.pop').forEach(p => p.addEventListener('toggle', e => { if (e.newState !== 'open') return;
    if (innerWidth <= 640) { p.style.left = 0; p.style.top = 'auto'; p.style.bottom = 0; return; }
    const r = (opener ? $('i', opener) || opener : p).getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight; p.style.bottom = 'auto';
    p.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px'; p.style.top = (r.bottom + 12 + h < innerHeight ? r.bottom + 12 : Math.max(12, r.top - h - 12 > 12 ? r.top - h - 12 : innerHeight - h - 12)) + 'px'; }));
  /* ---------- route ---------- */
  const map = $('.map'); if (!map) return;
  const st = $$('.st', map), key = 'rp-here-' + map.dataset.slug, wide = matchMedia('(min-width:1200px)'), RM = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); map.prepend(svg);
  let here = -1; try { const v = localStorage.getItem(key); if (v !== null) here = +v; } catch (e) {}
  let cur = here >= 0 && here < st.length ? here : 0, nodes = [], koi, pos = null, raf;
  const KOI = '<g id="koi"><g transform="scale(.62)"><path d="M-30 0Q-46 -14 -56 -13Q-49 -3 -47 0Q-49 3 -56 13Q-46 14 -30 0Z" style="fill:#fff;fill-opacity:.85;stroke:none"/><path d="M4 -9Q-6 -22 -15 -20Q-11 -12 -8 -8ZM4 9Q-6 22 -15 20Q-11 12 -8 8Z" style="fill:#fff;fill-opacity:.85;stroke:none"/><path d="M26 0C24 -8 12 -12 0 -11C-14 -10 -26 -5 -34 0C-26 5 -14 10 0 11C12 12 24 8 26 0Z" style="fill:#fffaf6;stroke:none"/><ellipse cx="13" cy="-1" rx="7" ry="6.5" fill="#d93a2e"/><ellipse cx="-5" cy="3" rx="8" ry="6" fill="#d93a2e"/><ellipse cx="-21" cy="-1" rx="6" ry="4" fill="#d93a2e"/><circle cx="20" cy="-5.5" r="1.5" fill="#3a0e0b"/><circle cx="20" cy="5.5" r="1.5" fill="#3a0e0b"/></g></g>';
  function draw() {
    const m = map.getBoundingClientRect(), at = e => { const r = e.getBoundingClientRect(); return {x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height}; };
    nodes = st.map(s => { const r = at($('.dl', s)); return {x: r.x + r.w / 2, y: r.y + r.h / 2 + 2, opt: s.dataset.opt === '1'}; });
    const f = st.findIndex(s => $('.fan', s)), P = [], W = wide.matches; let d = '';
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i], b = nodes[i + 1], c = (i < here ? 'done' : '') + (a.opt || b.opt ? ' opt' : '');
      if (i === f) {
        $$('.fan span', st[i]).forEach(s => { const r = at(s), y = r.y + r.h / 2;
          if (W) { const x1 = a.x + 20, x2 = b.x - 20, k = Math.max(26, (r.x - x1) * .55); d += `<path class="${c}" d="M${x1},${a.y}C${x1 + k},${a.y} ${r.x - k},${y} ${r.x},${y}M${r.x + r.w},${y}C${r.x + r.w + k},${y} ${x2 - k},${b.y} ${x2},${b.y}"/>`; }
          else d += `<path class="${c}" d="M${a.x},${y - 12}Q${a.x},${y} ${a.x + 14},${y}H${r.x}"/>`; });
        if (!W) d += `<path class="${c}" d="M${a.x},${a.y + 18}V${b.y - 20}"/>`;
        if (W) d += `<path class="loop" marker-end="url(#ar)" d="M${b.x - 26},${b.y - 22}C${b.x - 44},${b.y - 156} ${a.x + 44},${a.y - 156} ${a.x + 27},${a.y - 24}"/><text x="${(a.x + b.x) / 2}" y="${a.y - 129}" text-anchor="middle" fill="#fff" font-size="13" font-weight="500">Repeats until every department signs off</text>`;
        else d += `<path class="loop" marker-end="url(#ar)" d="M${b.x - 14},${b.y - 6}C${b.x - 27},${b.y - 40} ${a.x - 27},${a.y + 40} ${a.x - 15},${a.y + 10}"/>`;
      } else d += W ? `<path class="${c}" d="M${a.x + 20},${a.y}H${b.x - 20}"/>` : `<path class="${c}" d="M${a.x},${a.y + 18}V${b.y - 20}"/>`;
    }
    $$('.fbw', map).forEach(b => { if (!W) return b.removeAttribute('style'); const s = b.closest('.st'), i = st.indexOf(s), low = Math.max(...$$('.n,.o,.if', $('button', s)).map(e => { const r = at(e); return r.y + r.h; })); b.style.left = nodes[i].x + 'px'; b.style.top = low + 10 + 'px'; });
    st.forEach((s, i) => { const e = $('.fee', s); if (!e || !nodes[i + 1]) return; if (W) { e.style.left = (nodes[i].x + nodes[i + 1].x) / 2 + 'px'; e.style.top = nodes[i].y + 'px'; } else e.removeAttribute('style'); });
    svg.innerHTML = '<defs><marker id="ar" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>' + d + (W ? KOI : '');
    koi = $('#koi', svg); if (koi) put(pos === null ? cur : pos);
  }
  const FL = 44;   // the fish swims in a lane just above the line
  function put(p, dir = 1, t = 0) { pos = p; if (!koi) return; const i = Math.floor(p), f = p - i, a = nodes[i], b = nodes[Math.min(i + 1, nodes.length - 1)], fn = st.findIndex(s => $('.fan', s)), off = j => j === fn ? -12 : j === fn + 1 ? 12 : 0; koi.setAttribute('transform', `translate(${a.x + off(i) + (b.x + off(i + 1) - a.x - off(i)) * f},${a.y - FL + Math.sin(t / 110) * 3 * (f > 0 && f < 1 ? 1 : 0)}) scale(${dir},1)`); }
  function swim(to) { cancelAnimationFrame(raf); if (!koi || RM.matches || pos === null) { put(to); return; } const from = pos, dir = to >= from ? 1 : -1, t0 = performance.now(), D = Math.min(1500, 420 + Math.abs(to - from) * 260);
    (function f(n) { const k = Math.min(1, (n - t0) / D), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; put(from + (to - from) * e, k < 1 ? dir : 1, n); if (k < 1) raf = requestAnimationFrame(f); })(t0); }
  function open(i, scroll) {
    const was = cur, same = st[i].classList.contains('on'); cur = i;
    st.forEach((s, j) => { const on = j === i && !(same && !wide.matches && scroll === 'tap'); s.classList.toggle('on', on); $('button', s).setAttribute('aria-expanded', on); });
    draw(); if (wide.matches) { pos = pos === null ? i : pos; swim(i); }
    if (scroll === 'next' && !wide.matches) st[i].scrollIntoView({block: 'start', behavior: RM.matches ? 'auto' : 'smooth'});
  }
  function mark() { st.forEach((s, j) => { const b = $('.hr', s); b.setAttribute('aria-pressed', j === here); b.textContent = j === here ? 'You are here' : 'I am at this step'; }); }
  st.forEach((s, i) => {
    $('button', s).addEventListener('click', () => open(i, 'tap'));
    $('.hr', s).addEventListener('click', () => { here = here === i ? -1 : i; try { here < 0 ? localStorage.removeItem(key) : localStorage.setItem(key, here); } catch (e) {} mark(); draw(); });
    const n = $('.nx', s); if (n) n.addEventListener('click', () => open(i + 1, 'next'));
  });
  mark(); open(cur); new ResizeObserver(() => { if (pos !== null) pos = cur; draw(); }).observe(map); if (document.fonts) document.fonts.ready.then(draw);
})();
