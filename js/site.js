(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Work made in Qatar comes first, then everything else, each from newest to oldest.
  const FILMS = [...window.FILMS].sort((a, b) => (b.qatar || 0) - (a.qatar || 0) || b.date.localeCompare(a.date)), REEL = window.REEL, byId = Object.fromEntries(FILMS.map(f => [f.id, f]));
  const tag = new URL(document.currentScript.src).search;    // version set by tools/stamp.py, keeps the reel matched to its cut list
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const year = f => f.date.slice(0, 4);
  const tall = f => f.h > f.w;
  const url = (dir, f, ext = 'webp') => `media/${dir}/${f.id}.${ext}`;

  // The strip, the wall and the player's Next button all follow that order.
  let total = 0;
  FILMS.forEach(f => { f.at = total; total += f.d; });
  const locate = T => { T = clamp(T, 0, total - .05); const f = FILMS.find(f => T < f.at + f.d); return [f, T - f.at]; };

  /* ---------- skim sheets: one frame per second, ten across ---------- */
  const sheets = new Map();
  const load = f => {
    if (!sheets.has(f.id)) sheets.set(f.id, new Promise(ok => { const i = new Image(); i.onload = () => { f.ready = true; ok(); }; i.onerror = ok; i.src = url('skim', f); }));
    return sheets.get(f.id);
  };
  const colour = (f, t) => '#' + f.c.substr(clamp(Math.floor(t), 0, f.n - 1) * 6, 6);
  function tile(node, f, t) {
    const rows = Math.ceil(f.n / 10), i = clamp(Math.floor(t), 0, f.n - 1);
    if (node.dataset.film !== f.id) {
      node.dataset.film = f.id;
      node.style.backgroundImage = `url("${url('skim', f)}"),url("media/posters/${f.id}-s.webp")`;
      load(f);
    }
    node.style.backgroundSize = `1000% ${rows * 100}%,cover`;
    node.style.backgroundPosition = `${(i % 10) / 9 * 100}% ${rows > 1 ? Math.floor(i / 10) / (rows - 1) * 100 : 0}%,center`;
    node.style.backgroundColor = colour(f, t);
  }

  /* ---------- the page takes its light from the film on screen ---------- */
  const setGround = (g, i) => { document.body.style.setProperty('--ground', g); document.body.style.setProperty('--ink', i); };
  const lit = (hex, lo = .15, hi = .33) => {
    const [r, g, b] = [1, 3, 5].map(k => { const v = parseInt(hex.substr(k, 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return `oklch(${clamp(L * .62, lo, hi).toFixed(3)} ${Math.min(Math.hypot(A, B) * 1.9, .125).toFixed(3)} ${(Math.atan2(B, A) * 180 / Math.PI).toFixed(1)})`;
  };
  const sections = $$('[data-ground]');
  const lights = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    setGround(e.target.dataset.ground, e.target.dataset.ink);
    const id = e.target.closest('#selected') ? 'selected' : e.target.id;
    $$('.bar nav a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }), { rootMargin: '-50% 0px -50% 0px' });
  sections.forEach(s => lights.observe(s));

  /* ---------- the colour strip ---------- */
  function ribbon(root, { skim, rest, open }) {
    const segs = FILMS.map(f => { const s = el('div', 'seg'); s.style.flexGrow = f.d; s.style.backgroundImage = `url("${url('strips', f)}")`; root.append(s); return s; });
    const head = el('div', 'head'), tag = el('button', 'tag'); tag.type = 'button'; tag.tabIndex = -1;
    root.append(head, tag);
    root.tabIndex = 0; root.setAttribute('role', 'slider'); root.setAttribute('aria-label', 'Skim every film');
    root.setAttribute('aria-valuemin', 0); root.setAttribute('aria-valuemax', Math.round(total));
    let T = 0, film = null, w = root.clientWidth, tagW = 0, timer;
    const gut = () => parseFloat(getComputedStyle(document.body).getPropertyValue('--x')) || 16;
    new ResizeObserver(() => { w = root.clientWidth; tagW = tag.offsetWidth; place(T); }).observe(root);
    function place(t, live) {
      T = clamp(t, 0, total - .05);
      const [f, at] = locate(T), x = T / total * w;
      if (f !== film) {
        segs[FILMS.indexOf(film)]?.classList.remove('on'); film = f; segs[FILMS.indexOf(f)].classList.add('on');
        tag.innerHTML = `<b>${esc(f.title)}</b><span>${esc(f.client)}</span>`; tagW = tag.offsetWidth;
        tag.setAttribute('aria-label', `Watch ${f.title}, ${f.client}`);
      }
      head.style.transform = `translateX(${x}px)`;
      const g = parseFloat(getComputedStyle(root.parentElement.querySelector('.hero-facts,.contact-text') || root).paddingLeft) || gut();
      tag.style.transform = `translateX(${clamp(x - 5, g, Math.max(g, w - tagW - g))}px)`;
      root.setAttribute('aria-valuenow', Math.round(T)); root.setAttribute('aria-valuetext', `${f.title}, ${f.client}, ${mmss(at)}`);
      if (live) { root.classList.add('live'); skim(f, at, T); }
      return [f, at];
    }
    const fromX = e => { const r = root.getBoundingClientRect(); return (e.clientX - r.left) / r.width * total; };
    const end = () => { root.classList.remove('live'); rest && rest(); };
    let down = null;
    root.addEventListener('pointermove', e => { if (tag.contains(e.target)) return; if (e.pointerType === 'mouse' || down) { clearTimeout(timer); place(fromX(e), true); } });
    root.addEventListener('pointerdown', e => { if (tag.contains(e.target)) return; down = e.clientX; if (e.pointerType !== 'mouse') { clearTimeout(timer); root.setPointerCapture(e.pointerId); place(fromX(e), true); } });
    root.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse' && down !== null) timer = setTimeout(end, 9000); down = null; });
    root.addEventListener('pointercancel', () => { down = null; end(); });
    root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { down = null; end(); } });
    root.addEventListener('click', e => { if (tag.contains(e.target)) { open(...locate(T), true); return; } if (e.pointerType !== 'touch' && e.detail) open(...place(fromX(e))); });
    root.addEventListener('keydown', e => {
      const i = FILMS.indexOf(film), go = { ArrowRight: T + 2, ArrowLeft: T - 2, ArrowUp: FILMS[Math.min(i + 1, FILMS.length - 1)]?.at, ArrowDown: FILMS[Math.max(i - 1, 0)]?.at, Home: 0, End: total }[e.key];
      if (go !== undefined) { e.preventDefault(); place(go, true); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(...locate(T)); }
    });
    root.addEventListener('blur', end);
    return { place, get busy() { return root.classList.contains('live'); } };
  }

  /* ---------- opening ---------- */
  const hero = $('.hero'), reel = $('#reel'), hs = $('#heroSkim'), hTile = $('.tile', hs), hVid = $('video', hs);
  const portrait = () => innerHeight > innerWidth * 1.05;
  let shape;
  const setReel = () => {
    const s = portrait() ? 'reel-tall' : 'reel'; if (s === shape) return; shape = s;
    reel.poster = `media/${s}.webp${tag}`; reel.src = `media/${s}.mp4${tag}`; if (!paused) reel.play().catch(() => {});
  };
  let paused = calm;
  const toggle = $('#reelToggle');
  const showPause = () => toggle.textContent = paused ? 'Play reel' : 'Pause reel';
  toggle.onclick = () => { paused = !paused; paused ? reel.pause() : reel.play(); showPause(); };
  showPause(); setReel(); addEventListener('resize', setReel);

  let settle;
  function fitHero(f) {
    const W = hs.clientWidth, H = hs.clientHeight, r = f.w / f.h;
    const [w, h] = tall(f) === (H > W) ? [Math.max(W, H * r), Math.max(H, W / r)] : [Math.min(W, H * r), Math.min(H, W / r)];
    for (const n of [hTile, hVid]) { n.style.width = w + 'px'; n.style.height = h + 'px'; }
  }
  const strip = ribbon($('#heroRibbon'), {
    skim(f, at) {
      hero.classList.add('skimming'); hs.classList.add('show'); reel.pause();
      hVid.classList.remove('ready'); hVid.pause();
      fitHero(f); tile(hTile, f, at);
      clearTimeout(settle);
      settle = setTimeout(() => {           // hold still and the film itself takes over from the sheet
        const src = url('films', f, 'mp4');
        if (!hVid.src.endsWith(src)) hVid.src = src;
        hVid.currentTime = at;
        hVid.onseeked = () => { hVid.onseeked = null; if (hs.classList.contains('show')) { hVid.classList.add('ready'); if (!calm) hVid.play().catch(() => {}); } };
      }, 260);
    },
    rest() {
      clearTimeout(settle); hVid.pause(); hVid.classList.remove('ready');
      hero.classList.remove('skimming'); hs.classList.remove('show');
      if (!paused && !player.open) reel.play().catch(() => {});
    },
    open: (f, at) => openFilm(f, at)
  });
  let heroSeen = true;
  function follow() {                        // each cut in the reel sends the playhead to where that shot lives
    if (heroSeen && !strip.busy) {
      const t = reel.currentTime; let c = REEL[0];
      for (const r of REEL) if (r[0] <= t + .02) c = r;
      strip.place(byId[c[1]].at + c[2] + t - c[0]);
    }
    requestAnimationFrame(follow);
  }
  follow();
  new IntersectionObserver(([e]) => {
    heroSeen = e.isIntersecting; $('#bar').classList.toggle('on', e.intersectionRatio < .12);
    if (!paused && !strip.busy) heroSeen ? reel.play().catch(() => {}) : reel.pause();
  }, { threshold: [0, .12] }).observe(hero);

  // Set the name to exactly fill the width.
  const name = $('#name');
  function fitName() {
    const probe = txt => { const p = el('span'); p.textContent = txt; p.style.cssText = 'position:absolute;visibility:hidden;display:inline-block;font-size:100px;letter-spacing:-.012em'; name.append(p); const w = p.offsetWidth; p.remove(); return 100 / (w + 1); };
    name.style.setProperty('--fit', probe('Vishnu Vijay').toFixed(4)); name.style.setProperty('--fit2', Math.min(probe('Vishnu'), .5).toFixed(4));
  }
  document.fonts.load('800 100px "Anek Latin"').then(fitName, fitName); document.fonts.ready.then(fitName);

  /* ---------- selected films ---------- */
  const running = new Set();
  const near = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) { if (!v.src) v.src = v.dataset.src; running.add(v); if (!calm) v.play().catch(() => {}); }
    else { running.delete(v); v.pause(); }
  }), { rootMargin: '15% 0px' });

  $$('.frame').forEach(box => {
    const host = box.dataset.film ? box : box.closest('.scene'), f = byId[host.dataset.film], start = +host.dataset.in;
    if (!f) return box.remove();
    box.classList.toggle('up', tall(f));
    const shot = el('a', 'shot'); shot.href = '#film=' + f.id; shot.setAttribute('aria-label', `Watch ${f.title}, ${f.client}`);
    shot.style.aspectRatio = `${f.w}/${f.h}`; shot.style.backgroundImage = `url("${url('posters', f)}")`;
    const v = el('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' }); v.dataset.src = url('loops', f, 'mp4');
    const t = el('div', 'tile'), s = el('div', 'strip'), head = el('div', 'head');
    shot.append(v, t); s.append(head); s.style.backgroundImage = `url("${url('strips', f)}")`; box.append(shot, s);
    near.observe(v);
    v._tick = () => { if (!t.classList.contains('show')) head.style.transform = `translateX(${(start + v.currentTime) / f.d * s.clientWidth}px)`; };
    skimmer(s, f, (at, x) => { tile(t, f, at); t.classList.add('show'); head.style.transform = `translateX(${x}px)`; }, () => t.classList.remove('show'), at => openFilm(f, at, shot));
    shot.onclick = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); openFilm(f, 0, shot); };
    const play = el('a', 'play'); play.href = shot.hash; play.onclick = shot.onclick;
    if (box.classList.contains('up')) { play.textContent = mmss(f.d); play.setAttribute('aria-label', `Watch ${f.title}`); box.append(play); }
    else { play.textContent = `Watch, ${mmss(f.d)}`; const facts = el('span', 'facts'); facts.textContent = `${f.client}, ${year(f)}`; $('.note', box.parentElement).append(facts, play); }
  });
  (function tick() { running.forEach(v => v._tick()); requestAnimationFrame(tick); })();

  function skimmer(node, f, show, hide, click) {
    const at = e => { const r = node.getBoundingClientRect(), k = clamp((e.clientX - r.left) / r.width, 0, .9999); return [k * f.d, k * r.width]; };
    let down = false;
    node.addEventListener('pointerenter', () => load(f));
    node.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || down) show(...at(e)); });
    node.addEventListener('pointerdown', e => { down = true; if (e.pointerType !== 'mouse') { node.setPointerCapture(e.pointerId); show(...at(e)); } });
    node.addEventListener('pointerup', () => down = false);
    for (const n of ['pointerleave', 'pointercancel']) node.addEventListener(n, () => { down = false; hide(); });
    if (click) node.addEventListener('click', e => click(at(e)[0]));
  }

  /* ---------- every film ---------- */
  const wall = $('#wall'), filters = $('#filters'); let pick = '';
  const cards = FILMS.map(f => {
    const li = el('li'), a = el('a'); a.href = '#film=' + f.id;
    a.innerHTML = `<span class="shot" style="aspect-ratio:${f.w}/${f.h}"><img loading="lazy" decoding="async" alt="" src="media/posters/${f.id}-s.webp"><span class="tile"></span></span><span class="strip" style="background-image:url('${url('strips', f)}')"><span class="head"></span></span><span class="cap"><b>${esc(f.title)}</b>${esc(f.client)}, ${year(f)}</span>`;
    const shot = $('.shot', a), t = $('.tile', a), head = $('.head', a);
    const show = (at, x) => { tile(t, f, at); t.classList.add('show'); head.style.transform = `translateX(${x}px)`; };
    if (!touch) { a.style.touchAction = 'auto'; skimmer(a, f, show, () => t.classList.remove('show')); }
    a.onclick = e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); openFilm(f, 0, shot); };
    li.append(a); wall.append(li);
    return { f, li, a, t, show };
  });
  function layout() {                        // rows of equal height, whatever the shape of the film
    const W = wall.getBoundingClientRect().width - .6, g = innerWidth < 820 ? 10 : 14, target = innerWidth < 520 ? 168 : clamp(innerWidth * .205, 190, 360);
    let row = [], sum = 0;
    const flush = last => {
      const h = Math.min((W - g * (row.length - 1)) / sum, last ? target * 1.15 : 1e4);
      row.forEach(c => c.li.style.width = Math.floor(h * c.f.w / c.f.h * 100) / 100 + 'px'); row = []; sum = 0;
    };
    for (const c of cards) {
      c.li.hidden = !!pick && c.f.client !== pick; if (c.li.hidden) continue;
      row.push(c); sum += c.f.w / c.f.h;
      if ((W - g * (row.length - 1)) / sum <= target) flush();
    }
    if (row.length) flush(true);
  }
  layout(); let lastW = 0;
  new ResizeObserver(() => { if (wall.clientWidth !== lastW) { lastW = wall.clientWidth; layout(); } }).observe(wall);

  const count = {}; FILMS.forEach(f => count[f.client] = (count[f.client] || 0) + 1);
  const years = FILMS.map(year).sort();
  const say = { films: FILMS.length, brands: Object.keys(count).length, from: years[0], to: years.at(-1), minutes: Math.floor(total / 60) };
  $$('[data-say]').forEach(n => n.textContent = say[n.dataset.say]);
  [['', 'All films', FILMS.length], ...Object.entries(count).map(([c, n]) => [c, c, n])].forEach(([key, label, n]) => {
    const b = el('button', '', `${esc(label)}<sup>${n}</sup>`); b.type = 'button'; b.setAttribute('aria-pressed', key === pick);
    b.setAttribute('aria-label', `${label}, ${n} film${n > 1 ? 's' : ''}`);
    b.onclick = () => {
      pick = key; $$('button', filters).forEach(x => x.setAttribute('aria-pressed', x === b));
      if (calm || !document.startViewTransition) return layout();
      cards.forEach(c => c.li.style.viewTransitionName = 'c-' + c.f.id);
      document.startViewTransition(layout).finished.finally(() => cards.forEach(c => c.li.style.viewTransitionName = ''));
    };
    filters.append(b);
  });

  // On touch screens there is no hover, so whichever film sits mid-screen skims itself.
  if (touch && !calm) {
    let cur = null, step = 0;
    setInterval(() => {
      const r = wall.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0 || player.open) return;
      const best = cards.filter(c => !c.li.hidden).map(c => { const b = c.li.getBoundingClientRect(); return [Math.abs(b.top + b.height / 2 - innerHeight * .45) + b.left * .1, c]; }).sort((a, b) => a[0] - b[0])[0]?.[1];
      if (best !== cur) { if (cur) { cur.t.classList.remove('show'); cur.a.classList.remove('auto'); } cur = best; step = 0; if (cur) load(cur.f); return; }
      if (!cur?.f.ready) return;
      const f = cur.f, at = (step++ * 1.0) % f.d; cur.a.classList.add('auto'); cur.show(at, at / f.d * cur.a.clientWidth);
    }, 420);
  }

  /* ---------- player ---------- */
  const player = $('#player'), pv = $('#pVideo'), ps = $('#pStrip'), pHead = el('div', 'head'), peek = $('#peek'); ps.append(pHead);
  let now = null, lastBtn = null, pushed = false;
  function cue(f, at) {
    now = f; pv.poster = url('posters', f); pv.src = url('films', f, 'mp4'); 
    if (at) pv.addEventListener('loadedmetadata', () => { pv.currentTime = at; }, { once: true });
    pv.play().catch(() => {});
    $('#pTitle').textContent = f.title; $('#pClient').textContent = `${f.client}, ${year(f)}`;
    ps.style.backgroundImage = `url("${url('strips', f)}")`; ps.setAttribute('aria-valuemax', Math.round(f.d));
    player.style.setProperty('--lit', lit(colour(f, at)));
    load(f); document.title = `${f.title}, Vishnu Vijay`;
  }
  function openFilm(f, at = 0, from) {
    lastBtn = document.activeElement;
    const go = () => { peek.classList.remove('show'); player.append(peek); if (!player.open) player.showModal(); cue(f, at); ps.focus({ preventScroll: true }); };
    if (location.hash !== '#film=' + f.id) { history.pushState({ film: f.id }, '', '#film=' + f.id); pushed = true; }
    reel.pause(); hVid.pause(); running.forEach(v => v.pause());
    if (from && !calm && document.startViewTransition) {
      from.style.viewTransitionName = 'film';
      document.startViewTransition(() => { from.style.viewTransitionName = ''; pv.style.viewTransitionName = 'film'; go(); }).finished.finally(() => pv.style.viewTransitionName = '');
    } else go();
  }
  function closeFilm() {
    pv.pause(); pv.removeAttribute('src'); pv.load(); now = null; document.body.append(peek); peek.classList.remove('show');
    if (player.open) player.close();
    document.title = 'Vishnu Vijay, videographer and editor';
    if (!paused && heroSeen && !strip.busy) reel.play().catch(() => {});
    if (!calm) running.forEach(v => v.play().catch(() => {}));
    lastBtn?.focus?.({ preventScroll: true });
  }
  const leave = () => { if (pushed) { pushed = false; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); closeFilm(); } };
  const route = () => {
    const f = byId[(location.hash.match(/^#film=(.+)$/) || [])[1]];
    if (f && now !== f) openFilm(f); else if (!f && player.open) closeFilm();
  };
  addEventListener('popstate', route); addEventListener('hashchange', route);
  player.addEventListener('cancel', e => { e.preventDefault(); leave(); });
  $('#pClose').onclick = leave;
  const hop = n => { const f = FILMS[(FILMS.indexOf(now) + n + FILMS.length) % FILMS.length]; history.replaceState({ film: f.id }, '', '#film=' + f.id); cue(f, 0); };
  $('#pPrev').onclick = () => hop(-1); $('#pNext').onclick = () => hop(1);
  const flip = () => pv.paused ? pv.play() : pv.pause();
  $('#pPlay').onclick = pv.onclick = flip;
  pv.onplay = pv.onpause = pv.onended = () => $('#pPlay').textContent = pv.ended ? 'Replay' : pv.paused ? 'Play' : 'Pause';
  $('#pMute').onclick = () => pv.muted = !pv.muted;
  pv.onvolumechange = () => $('#pMute').textContent = pv.muted ? 'Unmute' : 'Mute';
  $('#pFull').onclick = () => (pv.requestFullscreen || pv.webkitRequestFullscreen || pv.webkitEnterFullscreen)?.call(pv);
  let lastS = -1;
  (function beat() {
    if (now) {
      const t = pv.currentTime; pHead.style.transform = `translateX(${t / now.d * ps.clientWidth}px)`;
      if (Math.floor(t * 2) !== lastS) {
        lastS = Math.floor(t * 2); $('#pTime').textContent = `${mmss(t)} / ${mmss(now.d)}`;
        ps.setAttribute('aria-valuenow', Math.round(t)); ps.setAttribute('aria-valuetext', `${mmss(t)} of ${mmss(now.d)}`);
        player.style.setProperty('--lit', lit(colour(now, t)));
      }
    }
    requestAnimationFrame(beat);
  })();
  function showPeek(f, at, x, bottom, h) {
    const t = $('.tile', peek), w = h * f.w / f.h; t.style.width = w + 'px'; t.style.height = h + 'px'; tile(t, f, at);
    peek.style.transform = `translate(${clamp(x - w / 2, 8, innerWidth - w - 8)}px,${bottom - h - 14}px)`; peek.classList.add('show');
  }
  let drag = false;
  const seek = e => { const r = ps.getBoundingClientRect(), k = clamp((e.clientX - r.left) / r.width, 0, .999); return [k * now.d, e.clientX, r.top]; };
  ps.addEventListener('pointerdown', e => { drag = true; ps.setPointerCapture(e.pointerId); pv.currentTime = seek(e)[0]; });
  ps.addEventListener('pointermove', e => { if (!now) return; const [t, x, y] = seek(e); showPeek(now, t, x, y, tall(now) ? 230 : 150); if (drag) pv.currentTime = t; });
  ps.addEventListener('pointerup', () => { drag = false; });
  for (const n of ['pointerleave', 'pointercancel']) ps.addEventListener(n, () => { drag = false; peek.classList.remove('show'); });
  player.addEventListener('keydown', e => {
    if (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
    const k = { ' ': flip, k: flip, ArrowRight: () => pv.currentTime += 3, ArrowLeft: () => pv.currentTime -= 3, m: $('#pMute').onclick, f: $('#pFull').onclick, n: () => hop(1), p: () => hop(-1) }[e.key];
    if (k && !e.metaKey && !e.ctrlKey) { e.preventDefault(); k(); }
  });

  /* ---------- contact ---------- */
  const contact = $('#contact'), ft = $('#footTile'), last = byId['more-time'];
  const rest = () => {                       // at rest the window holds one clean frame
    ft.removeAttribute('data-film'); ft.style.cssText = `aspect-ratio:${last.w}/${last.h};background:url("${url('posters', last)}") center/cover`;
    contact.dataset.ground = lit(colour(last, 49), .2, .3); end?.place(last.at + 49);
    const r = contact.getBoundingClientRect(); if (r.top < innerHeight / 2 && r.bottom > innerHeight / 2) setGround(contact.dataset.ground, contact.dataset.ink);
  };
  let end;
  end = ribbon($('#footRibbon'), {
    skim(f, at) { setGround(lit(colour(f, at), .16, .38), '#ffffff'); ft.style.aspectRatio = `${f.w}/${f.h}`; tile(ft, f, at); },
    rest, open: (f, at) => openFilm(f, at)
  });
  rest();
  let seen = ''; FILMS.forEach(f => { if (year(f) !== seen) { seen = year(f); const s = el('span'); s.textContent = seen; s.style.left = f.at / total * 100 + '%'; $('#years').append(s); } });

  const c = window.CONTACT || {}, links = [
    c.email && [`mailto:${c.email}`, 'Email', c.email],
    ...(c.whatsapp || []).filter(w => w.number).map(w => [`https://wa.me/${w.number.replace(/\D/g, '')}`, `WhatsApp, ${w.place}`, w.number]),
    c.instagram && [`https://www.instagram.com/${c.instagram.replace('@', '')}/`, 'Instagram', '@' + c.instagram.replace('@', '')],
    c.youtube && [c.youtube, 'YouTube', 'Watch the channel']].filter(Boolean);
  const list = $('#contactLinks');
  links.forEach(([href, label, text]) => { const li = el('li'), a = el('a'), s = el('span'), v = el('b'); a.href = href; s.textContent = label; v.textContent = text; a.append(s, ' ', v); if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; } li.append(a); list.append(li); });
  if (!links.length) { const li = el('li', 'todo'); li.textContent = 'Vishnu: add your email, WhatsApp and Instagram in js/contact.js. They will appear here in place of this note.'; list.append(li); }

  route();
})();
