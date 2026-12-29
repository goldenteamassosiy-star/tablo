{
  const $ = i => document.getElementById(i), O = Overlay, esc = O.esc;
  const DEMO = document.documentElement.dataset.mode === 'demo';
  const load = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');

  // A control link carries the key in its hash, which browsers never send to the server.
  const inLink = (/^#k=([0-9a-f]{32})$/.exec(location.hash) || [])[1];
  if (inLink) { keep('tablo-key', inLink); history.replaceState(null, '', location.pathname); }
  let key = inLink || load('tablo-key');
  if (!/^[0-9a-f]{32}$/.test(key || '')) { key = hex(); keep('tablo-key', key); }
  const slot = 'tablo-' + key.slice(0, 8);

  const squadA = '1 Aziz Rahimov\n2 Jasur Tosh\n4 Bekzod Olimov\n5 Sardor Nazar\n3 Ulug‘bek Qodir\n6 Davron Salim\n8 Otabek Yusuf\n10 Sherzod Karim\n7 Nodir Hamid\n11 Farrux Aliyev\n9 Temur Sobir';
  const squadB = '1 Rustam Bekov\n2 Anvar Zokir\n4 Ilhom Murod\n5 Shohruh Latif\n3 Kamol Rasul\n6 Bobur Ergash\n8 Jahongir Umar\n10 Doniyor Vali\n7 Sanjar Oybek\n11 Murod Hakim\n9 Eldor Sattor';
  const fresh = () => O.clean({
    lang: ui, pos: 'center', title: 'Do‘stlik kubogi', third: { name: 'Sherzod Karim', title: 'Lochin sardori' }, tick: { text: 'Keyingi o‘yin: Bo‘ron va Yulduz, yakshanba 18:00' },
    teams: [{ name: 'Lochin', code: 'LOC', color: '#c8102e', squad: squadA }, { name: 'Sharq', code: 'SHQ', color: '#174ea6', squad: squadB }],
  });
  let ui = load('tablo-lang'); if (!I18N[ui]) ui = 'uz';
  const t = k => I18N[ui][k] ?? k;
  let skew = 0; const now = () => Date.now() + skew;
  let S, untouched = false;
  try { S = O.clean(JSON.parse(load(slot))); if (!S.rev) S = null; } catch { S = null; }
  if (!S) {
    untouched = true; S = fresh(); const n = Date.now();
    S.clock = { on: true, base: 1720000, at: n };
    S.log = O.clean({ log: [{ id: 1, type: 'goal', team: 0, player: '10 Sherzod Karim', min: "12'" }, { id: 2, type: 'yellow', team: 1, player: '4 Ilhom Murod', min: "21'" }] }).log;
  }

  /* sync: whole state, highest rev wins */
  let id = '', busy = false, sent = 0, online = false;
  const adopt = s => { S = O.clean(s); sent = S.rev; untouched = false; past.length = 0; keep(slot, JSON.stringify(S)); paint(); };
  async function push() {
    if (DEMO || !id || busy || S.rev <= sent) return;
    busy = true; const rev = S.rev;
    try {
      const r = await fetch('/api/rooms/' + id, { method: 'PUT', headers: { 'x-key': key }, body: JSON.stringify(S) });
      if (r.status === 409) adopt((await r.json()).state);
      else if (r.ok) sent = Math.max(sent, rev);
      else throw 0;
      busy = false; push();
    } catch { busy = false; setTimeout(push, 2000); }
  }
  function status(v) { online = v; $('link').textContent = DEMO ? '' : t(v ? 'on' : 'offl'); }
  function listen() {
    const es = new EventSource('/api/rooms/' + id);
    es.onmessage = e => {
      const d = JSON.parse(e.data); skew = d.now - Date.now(); status(true);
      if (d.state && (untouched || d.state.rev > S.rev)) return adopt(d.state);
      if (d.state) sent = Math.max(sent, d.state.rev);
      else { sent = 0; if (!S.rev) S.rev = 1; }        // new room, or the server restarted
      push();
    };
    es.onerror = () => { status(false); if (es.readyState === 2) setTimeout(listen, 3000); };
  }
  async function join() {
    try {
      const r = await fetch('/api/id', { headers: { 'x-key': key } }); if (!r.ok) throw 0;
      id = (await r.json()).id;
      $('url').value = location.origin + '/o/' + id; $('ctl').value = location.origin + '/#k=' + key; listen();
    } catch { status(false); setTimeout(join, 3000); }
  }

  /* changes */
  const past = []; let lastTag = '';
  function change(fn, tag) {
    const before = JSON.stringify(S);
    fn(S); S = O.clean(S);
    if (JSON.stringify(S) === before) return;
    if (!tag || tag !== lastTag) { past.push(before); if (past.length > 40) past.shift(); }
    lastTag = tag || ''; untouched = false;
    S.rev++; keep(slot, JSON.stringify(S)); paint(); push();
  }
  function undo() {
    if (!past.length) return;
    const rev = S.rev; S = JSON.parse(past.pop()); S.rev = rev + 1; S.banner = null; lastTag = '';
    keep(slot, JSON.stringify(S)); paint(); push();
  }
  const stop = s => { s.clock = { on: false, base: O.elapsed(s, now()), at: 0 }; };
  const play = () => change(s => { if (s.clock.on) stop(s); else if (O.playing(s)) s.clock = { on: true, base: s.clock.base, at: now() }; });
  const period = p => change(s => {
    if (p === s.period) return;
    stop(s); s.period = p; s.added = 0;
    if (O.playing(s)) s.clock.base = O.start(s);
  });
  const add = (e, air) => change(s => {
    const x = { id: Date.now(), min: O.minute(s, now()), player: '', other: '', ...e };
    s.log.push(x); if (air) s.banner = { ...x, at: now() };
    if (air && e.type === 'goal') celebrate(e.team);
  });
  const drop = i => change(s => { const e = s.log.find(x => x.id === i); s.log = s.log.filter(x => x !== e); if (s.banner?.id === i) s.banner = null; });

  /* interface */
  let type = 'goal', side = 0, toastT;
  const toast = m => { $('toast').textContent = m; clearTimeout(toastT); toastT = setTimeout(() => $('toast').textContent = '', 2600); };
  const seg = (el, items, cur) => {
    const h = items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === String(cur)}">${el.id === 'style' ? `<i class="sw ${v}"><s></s><u></u><s></s></i>` : ''}${esc(l)}</button>`).join('');
    if (el._h !== h) { const f = el.contains(document.activeElement) && document.activeElement.dataset.v; el.innerHTML = el._h = h; if (f != null && f !== false) el.querySelector(`[data-v="${f}"]`)?.focus(); }
  };
  const path = (o, p) => p.split('.').reduce((a, k) => a[k], o);
  const put = (el, v) => { if (el === document.activeElement && el.type !== 'checkbox' && el.tagName !== 'SELECT') return; if (el.type === 'checkbox') el.checked = v; else if (el.value !== String(v)) el.value = v; };

  $('score').innerHTML = [0, 1].map(i => `<div class="side"><b></b><output></output><div><button data-a="minus" data-t="${i}" aria-label="-1">−</button><button data-a="plus" data-t="${i}" aria-label="+1">+</button><button class="main" data-a="goal" data-t="${i}"></button></div></div>`).join('');
  $('teams').innerHTML = [0, 1].map(i => `<div class="team"><label><span data-i="name"></span><input id="n${i}" maxlength="40" data-b="teams.${i}.name"></label>
    <div class="c"><label><span data-i="code"></span><input id="c${i}" maxlength="5" data-b="teams.${i}.code"></label><label><span data-i="color"></span><input id="k${i}" type="color" data-b="teams.${i}.color"></label><label><span data-i="logo"></span><input id="l${i}" type="file" accept="image/png,image/jpeg,image/webp" data-logo="${i}"></label></div>
    <button type="button" id="x${i}" data-nologo="${i}" data-i="nologo"></button>
    <label><span data-i="squad"></span><textarea id="s${i}" maxlength="1200" data-b="teams.${i}.squad"></textarea></label></div>`).join('');
  $('pens').innerHTML = [0, 1].map(i => `<div class="pen"><b></b><span></span><button data-p="1" data-t="${i}" data-i="hit"></button><button data-p="0" data-t="${i}" data-i="miss"></button><button data-p="x" data-t="${i}" data-i="back"></button></div>`).join('');

  function words() {
    document.documentElement.lang = ui;
    for (const e of document.querySelectorAll('[data-i]')) e.textContent = t(e.dataset.i);
    for (const e of document.querySelectorAll('[data-lang]')) e.setAttribute('aria-pressed', e.dataset.lang === ui);
    $('reset').textContent = t('reset'); status(online); $('log')._h = null; paint();
  }
  function paint() {
    [...$('score').children].forEach((el, i) => {
      const m = S.teams[i], n = parseInt(m.color.slice(1), 16), light = (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 150;
      el.style.setProperty('--c', m.color); el.style.setProperty('--t', light ? '#10131a' : '#fff');
      el.children[0].textContent = m.name; const sc = String(O.score(S, i)), out = el.children[1]; if (out.textContent !== sc) { if (out.textContent && window.anime && !matchMedia('(prefers-reduced-motion: reduce)').matches) anime.animate(out, { y: ['60%', '0%'], opacity: [0, 1], duration: 700, ease: 'outElastic(1,.6)', onComplete: a => a.revert() }); out.textContent = sc; } el.querySelector('[data-a=goal]').textContent = t('goal');
      $('x' + i).hidden = !m.logo;
      const p = $('pens').children[i]; p.children[0].textContent = m.code; p.children[1].textContent = S.pens[i].map(x => x ? '●' : '×').join('');
    });
    $('play').textContent = t(S.clock.on ? 'pause' : 'play'); $('play').disabled = !O.playing(S); $('undo').disabled = !past.length;
    seg($('period'), ['H1', 'HT', 'H2', 'E1', 'E2', 'PEN', 'FT'].map(p => [p, t(p)]), S.period);
    seg($('evtype'), ['goal', 'yellow', 'red', 'sub'].map(p => [p, t(p)]), type);
    seg($('evteam'), S.teams.map((m, i) => [String(i), m.name || m.code || String(i + 1)]), side);
    seg($('full'), [['', t('none')], ['board', t('board')], ...S.teams.map((m, i) => ['line' + i, `${t('line')}: ${m.code}`])], S.full);
    seg($('style'), ['arena', 'nova', 'esp', 'eng', 'classic', 'block', 'line'].map(p => [p, t('s_' + p)]), S.style);
    seg($('pos'), ['left', 'center', 'right'].map(p => [p, t(p)]), S.pos);
    $('pl1').textContent = t(type === 'sub' ? 'in' : 'player'); $('othbox').hidden = type !== 'sub';
    $('squad').innerHTML = S.teams[side].squad.split('\n').filter(x => x.trim()).map(x => `<option value="${esc(x.trim())}">`).join('');
    for (const el of document.querySelectorAll('[data-b]')) put(el, path(S, el.dataset.b));
    const sig = ui + S.log.map(e => e.id + e.type + e.team) + S.teams.map(m => m.code), log = $('log');
    if (log._h !== sig) {
      log._h = sig;
      log.innerHTML = S.log.length ? S.log.slice().reverse().map(e => `<div class="ev"><span>${esc(e.min)}</span><i class="${e.type}" title="${esc(t(e.type))}"></i><b>${esc(S.teams[e.team].code)}</b><input data-ev="${e.id}" id="e${e.id}" maxlength="50" aria-label="${esc(t('player'))}"><button data-del="${e.id}" aria-label="${esc(t('del'))}">×</button></div>`).join('') : `<p>${esc(t('nolog'))}</p>`;
    }
    for (const el of log.querySelectorAll('[data-ev]')) put(el, S.log.find(e => e.id === +el.dataset.ev).player);
    tick();
  }
  const view = O.mount($('view')); let trial = null;
  // plays the goal graphic in the preview only; nothing is saved or sent
  function rehearse() {
    const s = JSON.parse(JSON.stringify(S)), e = { id: 1, type: 'goal', team: side, player: S.teams[side].squad.split('\n')[7] || '', other: '', min: O.minute(S, now()) };
    s.full = ''; s.log.push(e); s.banner = { ...e, at: now() }; trial = { s: O.clean(s), end: Date.now() + 8000 }; celebrate(side); $('view').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  }
  function tick() {
    view.draw(trial && Date.now() < trial.end ? trial.s : S, now()); const c = O.clock(S, now()), v = c.main + (c.extra ? ' ' + c.extra : '');
    if ($('time').textContent !== v) $('time').textContent = v;
  }

  document.addEventListener('input', e => {
    const el = e.target, b = el.dataset.b;
    if (b) {
      const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseInt(el.value, 10) : el.value;
      if (el.type === 'number' && !Number.isFinite(v)) return;
      const p = b.split('.'), k = p.pop();
      change(s => { (p.length ? path(s, p.join('.')) : s)[k] = v; }, el.type === 'checkbox' ? '' : b);
    } else if (el.dataset.ev) change(s => { const x = s.log.find(q => q.id === +el.dataset.ev); x.player = el.value; if (s.banner?.id === x.id) s.banner.player = el.value; }, 'ev' + el.dataset.ev);
  });
  document.addEventListener('change', async e => {
    const i = e.target.dataset.logo; if (i == null || !e.target.files[0]) return;
    const url = URL.createObjectURL(e.target.files[0]);
    try {
      const im = new Image(); im.src = url; await im.decode();
      const k = Math.min(1, 240 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/png'); change(s => { s.teams[i].logo = d; });
    } catch { toast(t('badimg')); }
    URL.revokeObjectURL(url); e.target.value = '';
  });
  let sure = 0;
  const copy = async i => { try { await navigator.clipboard.writeText($(i).value); toast(t('copied')); } catch { $(i).focus(); $(i).select(); toast(t('nocopy')); } };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, box = b.parentElement.id, i = +d.t;
    if (d.lang) { ui = d.lang; keep('tablo-lang', ui); const go = () => { change(s => { s.lang = ui; }); words(); }; if (document.startViewTransition) document.startViewTransition(go); else go(); }
    else if (d.a === 'goal') add({ type: 'goal', team: i }, true);
    else if (d.a === 'plus') add({ type: 'goal', team: i }, false);
    else if (d.a === 'minus') { const g = S.log.filter(x => x.type === 'goal' && x.team === i).pop(); if (g) drop(g.id); }
    else if (box === 'period') period(d.v);
    else if (box === 'evtype') { type = d.v; paint(); }
    else if (box === 'evteam') { side = +d.v; paint(); }
    else if (box === 'style' || box === 'pos') change(s => { s[box] = d.v; });
    else if (box === 'full') change(s => { s.full = d.v; });
    else if (d.p) change(s => { if (d.p === 'x') s.pens[i].pop(); else { s.pens[i].push(+d.p); if (s.period !== 'PEN') { stop(s); s.period = 'PEN'; } } });
    else if (d.del) drop(+d.del);
    else if (d.nologo) change(s => { s.teams[d.nologo].logo = ''; });
    else if (b.id === 'play') play();
    else if (b.id === 'undo') undo();
    else if (b.id === 'try') rehearse();
    else if (b.id === 'copy') copy('url');
    else if (b.id === 'copy2') copy('ctl');
    else if (b.id === 'dotime') {
      const m = /^(\d{1,3})(?::([0-5]?\d))?$/.exec($('settime').value.trim());
      if (!m) return toast(t('badtime'));
      change(s => { s.clock = { on: s.clock.on, base: (+m[1] * 60 + +(m[2] || 0)) * 1000, at: s.clock.on ? now() : 0 }; }); $('settime').value = '';
    } else if (b.id === 'reset') {
      if (Date.now() - sure > 4000) { sure = Date.now(); b.textContent = t('sure'); setTimeout(() => b.textContent = t('reset'), 4000); return; }
      sure = 0; b.textContent = t('reset');   // teams and look stay, the match itself is cleared
      change(s => { s.log = []; s.pens = [[], []]; s.banner = null; s.period = 'H1'; s.added = 0; s.full = ''; s.clock = { on: false, base: 0, at: 0 }; });
      scrollTo(0, 0);
    }
  });
  $('evform').addEventListener('submit', e => { e.preventDefault(); add({ type, team: side, player: $('player').value.trim(), other: type === 'sub' ? $('other').value.trim() : '' }, true); $('player').value = $('other').value = ''; });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); play(); }
    else if (e.key === '1' || e.key === '2') add({ type: 'goal', team: e.key - 1 }, true);
    else if (e.code === 'KeyZ') undo();
  });

  /* motion: every effect here is decoration and is skipped for reduced motion */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, A = window.anime;
  let cutT;
  function celebrate(i) {
    const cut = $('cut'); cut.classList.remove('on'); void cut.offsetWidth; cut.classList.add('on');
    clearTimeout(cutT); cutT = setTimeout(() => cut.classList.remove('on'), 4200);
    if (calm || !window.confetti) return;
    const r = $('view').getBoundingClientRect(), y = Math.min(.95, Math.max(.1, r.bottom / innerHeight)), colors = [S.teams[i].color, '#ffffff', '#d6ff3d'];
    for (const [x, angle] of [[r.left / innerWidth, 60], [r.right / innerWidth, 120]]) confetti({ particleCount: 70, spread: 60, startVelocity: 48, angle, origin: { x, y }, colors, disableForReducedMotion: true });
  }
  const film = $('film');
  if (!calm && !navigator.connection?.saveData) { film.src = 'stadium.mp4'; film.play().catch(() => {}); film.addEventListener('playing', () => film.classList.add('on'), { once: true }); }
  if (A && !calm) {
    A.animate('header, .head, .screen, .dock', { opacity: [0, 1], y: [40, 0], delay: A.stagger(90), duration: 900, ease: 'out(4)', onComplete: a => a.revert() });
    document.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) A.animate(b, { scale: [.92, 1], duration: 600, ease: 'outElastic(1,.5)', onComplete: a => a.revert() }); });
  }

  /* the ball: 40 rendered frames, turned by dragging, scrolling, or on its own */
  const N = 40, cv = $('ball'), g = cv.getContext('2d'), shots = []; let f = 0, v = .12, held = null, seen = false, wasY = scrollY, drawn = -1;
  const ballIO = new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen && !shots.length) { for (let i = 0; i < N; i++) { const m = new Image(); m.src = `ball-${String(i).padStart(2, '0')}.webp`; shots.push(m); } } if (seen) requestAnimationFrame(roll); }, { rootMargin: '300px' });
  ballIO.observe(cv);
  function roll() {
    if (!seen) return;
    if (held === null) { const y = scrollY; v += (y - wasY) * .004; wasY = y; v += ((calm ? 0 : .12) - v) * .04; f += v; }
    const k = ((Math.round(f) % N) + N) % N, m = shots[k];
    if (k !== drawn && m?.complete && m.naturalWidth) { g.clearRect(0, 0, cv.width, cv.height); g.drawImage(m, 0, 0, cv.width, cv.height); drawn = k; }
    requestAnimationFrame(roll);
  }
  cv.addEventListener('pointerdown', e => { held = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (held !== null) { v = (e.clientX - held) * .09; f += v; held = e.clientX; } });
  for (const x of ['pointerup', 'pointercancel']) cv.addEventListener(x, () => { held = null; wasY = scrollY; });

  if (DEMO) { $('linkbox').hidden = true; $('demo').hidden = false; } else join();
  words(); setInterval(tick, 100);
}
