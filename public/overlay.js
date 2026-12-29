// Shared by the preview and the output page. State is data only: clean() checks every value.
const Overlay = (() => {
  const W = {
    uz: { goal: 'GOL!', yellow: 'Sariq kartochka', red: 'Qizil kartochka', sub: 'Almashtirish', H1: '1-taym', HT: 'Tanaffus', H2: '2-taym', E1: '1-qo‘shimcha taym', E2: '2-qo‘shimcha taym', PEN: 'Penaltilar seriyasi', FT: 'O‘yin tugadi', pre: 'Tez orada', ht: 'TAN', ft: 'YAKUN', pen: 'PEN', pens: 'pen.' },
    ru: { goal: 'ГОЛ!', yellow: 'Жёлтая карточка', red: 'Красная карточка', sub: 'Замена', H1: '1-й тайм', HT: 'Перерыв', H2: '2-й тайм', E1: '1-й доп. тайм', E2: '2-й доп. тайм', PEN: 'Серия пенальти', FT: 'Матч окончен', pre: 'Скоро начало', ht: 'ПЕР', ft: 'КОНЕЦ', pen: 'ПЕН', pens: 'пен.' },
    en: { goal: 'GOAL!', yellow: 'Yellow card', red: 'Red card', sub: 'Substitution', H1: '1st half', HT: 'Half-time', H2: '2nd half', E1: 'Extra time 1', E2: 'Extra time 2', PEN: 'Penalty shoot-out', FT: 'Full-time', pre: 'Coming up', ht: 'HT', ft: 'FT', pen: 'PEN', pens: 'pens' },
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  const one = (v, list) => list.includes(v) ? v : list[0];
  const team = (t = {}) => ({
    name: str(t?.name, 40), code: str(t?.code, 5), color: /^#[0-9a-f]{6}$/i.test(t?.color) ? t.color : '#0c5b36',
    logo: /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(t?.logo) ? t.logo : '', squad: str(t?.squad, 1200),
  });
  const TYPES = ['goal', 'yellow', 'red', 'sub'];
  const ev = e => ({ id: num(e?.id, 0, 1e15, 0), type: one(e?.type, TYPES), team: e?.team === 1 ? 1 : 0, player: str(e?.player, 50), other: str(e?.other, 50), min: str(e?.min, 8) });
  const clean = s => ({
    rev: num(s?.rev, 0, 1e15, 0), lang: one(s?.lang, ['uz', 'ru', 'en']), style: one(s?.style, ['nova', 'esp', 'eng', 'classic', 'block', 'line']), pos: one(s?.pos, ['left', 'center', 'right']),
    title: str(s?.title, 80), teams: [team(s?.teams?.[0]), team(s?.teams?.[1])], period: one(s?.period, ['H1', 'HT', 'H2', 'E1', 'E2', 'PEN', 'FT']),
    half: num(s?.half, 1, 60, 45), added: num(s?.added, 0, 30, 0),
    clock: { on: !!s?.clock?.on, base: num(s?.clock?.base, 0, 2e7, 0), at: num(s?.clock?.at, 0, 1e14, 0) },
    log: (Array.isArray(s?.log) ? s.log : []).slice(-80).map(ev),
    banner: s?.banner ? { ...ev(s.banner), at: num(s.banner.at, 0, 1e14, 0) } : null,
    pens: [0, 1].map(i => (Array.isArray(s?.pens?.[i]) ? s.pens[i] : []).slice(0, 20).map(x => x ? 1 : 0)),
    bug: s?.bug !== false, full: one(s?.full, ['', 'board', 'line0', 'line1']),
    third: { on: !!s?.third?.on, name: str(s?.third?.name, 60), title: str(s?.third?.title, 80) }, tick: { on: !!s?.tick?.on, text: str(s?.tick?.text, 400) },
  });
  const ink = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 150 ? '#10131a' : '#fff'; };
  const css = t => `style="--c:${t.color};--t:${ink(t.color)}"`;
  const crest = t => t.logo ? `<img src="${t.logo}" alt="">` : `<span class="mono">${esc((t.name || t.code).slice(0, 1))}</span>`;
  const img = t => t.logo ? `<img src="${t.logo}" alt="">` : '';
  const mmss = ms => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const start = (s, p = s.period) => ({ H1: 0, H2: s.half, E1: 2 * s.half, E2: 2 * s.half + 15 }[p] || 0) * 6e4;
  const end = s => start(s) + (s.period[0] === 'E' ? 15 : s.half) * 6e4;
  const elapsed = (s, now) => s.clock.base + (s.clock.on ? Math.max(0, now - s.clock.at) : 0);
  const playing = s => /^[HE]\d$/.test(s.period);
  function clock(s, now) {
    const w = W[s.lang];
    if (!playing(s)) return { main: w[s.period.toLowerCase()], extra: '' };
    const t = elapsed(s, now), e = end(s);
    return { main: mmss(Math.min(t, e)), extra: t >= e ? '+' + mmss(t - e) : '' };
  }
  function minute(s, now) {
    if (!playing(s)) return '';
    const t = elapsed(s, now), e = end(s);
    return t >= e ? `${e / 6e4}+${Math.floor((t - e) / 6e4) + 1}'` : `${Math.floor(t / 6e4) + 1}'`;
  }
  const score = (s, i) => s.log.filter(e => e.type === 'goal' && e.team === i).length;
  const LAST = 8000;

  function layers(s, now) {
    const w = W[s.lang], [a, b] = s.teams, c = clock(s, now), o = {}, n = s.banner, live = n && now - n.at < LAST;
    const reds = i => { const n = s.log.filter(e => e.type === 'red' && e.team === i).length; return n ? `<span class="rc">${'<i></i>'.repeat(Math.min(n, 5))}</span>` : ''; };
    const tm = (t, i) => `<div class="tm" ${css(t)}>${i ? '' : img(t)}${esc(t.code)}${i ? img(t) : ''}${reds(i)}</div>`;
    const ps = i => s.pens[i].reduce((x, y) => x + y, 0);
    let pens = '';
    if (s.period === 'PEN') {
      const k5 = Math.max(5, s.pens[0].length, s.pens[1].length);
      pens = `<div class="pens">${[0, 1].map(i => `<div><span>${esc(s.teams[i].code)}</span>${Array.from({ length: k5 }, (_, k) => `<i class="${['n', 'y'][s.pens[i][k]] || ''}"></i>`).join('')}<b>${ps(i)}</b></div>`).join('')}</div>`;
    }
    o.bug = s.bug && (live || s.full !== 'board') ? `<div class="s-${s.style} p-${s.pos}"><div class="bug"><div class="row">${tm(a, 0)}<div class="sc"><b>${score(s, 0)}</b><i> - </i><b>${score(s, 1)}</b></div>${tm(b, 1)}<div class="tk"><div class="ck" data-ck></div>${c.extra ? '<div class="ex" data-ex></div>' : ''}${s.added && playing(s) ? `<div class="ex">+${s.added}</div>` : ''}</div></div>${pens}</div></div>` : '';
    if (live) {
      const t = s.teams[n.team], card = n.type === 'yellow' || n.type === 'red';
      const k = card ? `<div class="k card"><i class="cd ${n.type}"></i></div>` : `<div class="k" ${css(t)}>${n.type === 'goal' ? w.goal : '⇄'}</div>`;
      const sub = n.type === 'sub' && n.other ? '↓ ' + n.other : n.type === 'goal' ? t.name : `${w[n.type]}, ${t.name}`;
      o.ban = `<div class="ban">${k}<div class="d"><b>${n.type === 'sub' && n.player ? '↑ ' : ''}${esc(n.player || t.name)}</b><span>${esc(n.type === 'goal' && !n.player ? `${score(s, 0)} - ${score(s, 1)}` : sub)}</span></div>${n.min ? `<div class="m">${esc(n.min)}</div>` : ''}</div>`;
    } else o.ban = '';
    o.third = s.third.on && !live && s.full === '' && s.third.name ? `<div class="third"><b>${esc(s.third.name)}</b>${s.third.title ? `<span>${esc(s.third.title)}</span>` : ''}</div>` : '';
    o.tick = s.tick.on && s.tick.text ? `<div class="tick"><span style="animation-duration:${Math.round(12 + s.tick.text.length / 9)}s">${esc(s.tick.text)}</span></div>` : '';
    o.full = '';
    if (live) { /* an event takes the screen; the board or line-up returns after it */ }
    else if (s.full === 'board') {
      const g = i => s.log.filter(e => e.type === 'goal' && e.team === i && e.player).slice(-7).map(e => `<div>${esc(e.player)} ${esc(e.min)}</div>`).join('');
      const pre = s.period === 'H1' && !s.clock.on && !s.clock.base;
      const t = x => `<div class="t" ${css(x)}>${crest(x)}<div>${esc(x.name)}</div></div>`;
      const pk = s.pens[0].length + s.pens[1].length ? `<small>${ps(0)} - ${ps(1)} ${w.pens}</small>` : '';
      o.full = `<div class="big"><h2>${s.title ? esc(s.title) + ' · ' : ''}${pre ? w.pre : w[s.period]}</h2><div class="vs">${t(a)}<div class="n">${pre ? 'VS' : `<div>${score(s, 0)} - ${score(s, 1)}</div>${pk}`}</div>${t(b)}</div><div class="g"><div>${g(0)}</div><div>${g(1)}</div></div></div>`;
    } else if (s.full) {
      const t = s.teams[+s.full.slice(4)];
      o.full = `<div class="lin" ${css(t)}><h2>${crest(t)}${esc(t.name)}</h2>${t.squad.split('\n').filter(x => x.trim()).slice(0, 11).map(x => `<p>${esc(x.trim())}</p>`).join('')}</div>`;
    }
    return { o, c };
  }

  function mount(root) {
    root.classList.add('ov');
    root.innerHTML = '<div class="stage">' + ['full', 'third', 'ban', 'tick', 'bug'].map(k => `<div class="lay off l-${k}" data-l="${k}"></div>`).join('') + '</div>';
    const stage = root.firstChild, els = {}, last = {};
    for (const e of stage.children) { els[e.dataset.l] = e; last[e.dataset.l] = ''; }
    const fit = () => {
      const k = Math.min(root.clientWidth / 1920, root.clientHeight / 1080);
      stage.style.transform = `translate(${(root.clientWidth - 1920 * k) / 2}px,${(root.clientHeight - 1080 * k) / 2}px) scale(${k})`;
    };
    const ro = new ResizeObserver(fit); ro.observe(root); fit();
    return {
      draw(s, now) {
        const { o, c } = layers(s, now);
        if (stage.dataset.s !== s.style) stage.dataset.s = s.style;
        for (const k in els) {
          if (o[k] === last[k]) continue;
          const was = k === 'bug' && [...els.bug.querySelectorAll('.sc b')].map(e => e.textContent);
          if (o[k]) els[k].innerHTML = o[k];          // when hiding, the old content fades out
          if (was && was.length) els.bug.querySelectorAll('.sc b').forEach((e, i) => e.classList.toggle('pop', e.textContent !== was[i]));
          els[k].classList.toggle('off', !o[k]);
          last[k] = o[k];
        }
        const set = (q, v) => { const e = els.bug.querySelector(q); if (e && e.textContent !== v) e.textContent = v; };
        set('[data-ck]', c.main); if (c.extra) set('[data-ex]', c.extra);
      },
    };
  }
  return { mount, clean, clock, minute, score, start, elapsed, playing, esc };
})();
if (typeof module !== 'undefined') module.exports = Overlay;
