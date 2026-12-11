/*
 * app.js — every panel of the dashboard.
 * Each panel is an element with data-draw="name" in index.html; the functions below draw them
 * from dash.data('daily') and dash.data('meals') (see js/dash.js). Targets come from js/config.js.
 */
window.PX_STATE = { sel: null, week: null };
window.PX_ALL = ['mascot', 'quests', 'quest-count', 'level', 'achv-count', 'achv', 'review', 'daychip', 'week', 'mv', 'chip', 'meter', 'verdict', 'sleepdur', 'sleepchip', 'sstats', 'sleep-tl', 'meal-list', 'kcal-chart', 'sleep-chart'];
window.PX_REDRAW = () => window.PX_ALL.forEach(n => dash.draw(n));

(function () {
  const T = window.PX_T, MEAL = window.PX_MEAL, MC = window.PX_MC, ORDER = window.PX_ORDER, S = window.PX_STATE;
  const fmt = d3.format(',');
  const num = (v) => (v == null || v === '') ? NaN : Number(v);
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const rows = () => { const d = dash.data('daily'); return d.status === 'ok' ? d.data : []; };
  const latest = () => rows().map(r => String(r.date)).sort().pop() || null;
  const selDate = () => S.sel || latest();
  const selRow = () => { const s = selDate(); return rows().find(r => String(r.date) === s) || null; };
  const D = (s) => new Date(s + 'T00:00:00Z');
  const iso = d3.utcFormat('%Y-%m-%d');
  const monday = (s) => { const d = D(s); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return iso(d); };
  const pick = (s) => { S.sel = s; S.week = monday(s); window.PX_REDRAW(); };
  // clock time -> hours on a 21:00..36:00 line (times before noon count as "after midnight")
  const toH = (s, morning) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); if (!m) return NaN; let h = +m[1] + (+m[2]) / 60; if (morning || h < 12) h += 24; return h; };
  const hm = (h) => { const t = Math.round(h * 60) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const BED = hm(T.bed), WAKE = hm(T.wake), BEDH = T.bed < 12 ? T.bed + 24 : T.bed, WAKEH = T.wake + 24;
  const MID = (T.kcalLo + T.kcalHi) / 2;
  const state = (v, t, dir) => !isFinite(v) ? 'none' : dir === 'max' ? (v > t ? 'bad' : 'good') : (v >= t * 0.9 ? 'good' : 'warn');

  document.querySelectorAll('.px-prev,.px-next').forEach(b => b.addEventListener('click', () => {
    const base = S.week || monday(selDate() || iso(new Date()));
    const d = D(base); d.setUTCDate(d.getUTCDate() + (b.classList.contains('px-next') ? 7 : -7));
    S.week = iso(d); dash.draw('week');
  }));

  // ---------- mascot: a little pixel crab whose mood follows the selected day ----------
  dash.draw('mascot', (el) => {
    el.replaceChildren();
    const r = selRow(); const k = r ? num(r.kcal) : NaN; const b = r ? toH(r.bedtime, false) : NaN;
    const late = isFinite(b) && b - BEDH > 1;
    let mood = 'none', say = '把三餐记下来，我来算！';
    if (isFinite(k) && k > T.kcalHi) { mood = 'over'; say = '超了 ' + fmt(Math.round(k - T.kcalHi)) + ' 千卡！明天收一收'; }
    else if (late) { mood = 'sleepy'; say = '昨晚又熬夜了……' + (isFinite(k) ? (k < T.kcalLo ? '今天还能吃 ' + fmt(Math.round(T.kcalHi - k)) + ' 千卡' : '饮食达标了！') : '今晚早点睡'); }
    else if (isFinite(k)) { mood = 'happy'; say = k < T.kcalLo ? '还能吃 ' + fmt(Math.round(T.kcalHi - k)) + ' 千卡，蛋白质优先！' : '今天达标啦！'; }
    const BEDM = window.PX_BED ? window.PX_BED.mode() : null;
    if (BEDM) { mood = 'sleepy'; say = window.PX_BED.line(); }
    el.dataset.mood = mood;
    const G = mood === 'sleepy'
      ? ['..BBBBBBBBBB..', '..BBBBBBBBBB..', '..BBBBBBBBBB..', '..BEEBBBBEEB..', 'BBBBBBBBBBBBBB', 'BBBBBBBBBBBBBB', '..BBBBBBBBBB..', '..SSSSSSSSSS..', '...L.L..L.L...', '...L.L..L.L...']
      : ['..BBBBBBBBBB..', '..BBBBBBBBBB..', '..BBEBBBBEBB..', '..BBEBBBBEBB..', 'BBBBBBBBBBBBBB', 'BBBPBBBBBBPBBB', '..BBBBBBBBBB..', '..SSSSSSSSSS..', '...L.L..L.L...', '...L.L..L.L...'];
    const C = { B: '#d97757', S: '#a8502f', L: '#a8502f', E: '#000', P: mood === 'happy' ? '#ff77a8' : '#d97757' };
    const c = 8, W = 16 * c, H = 10 * c;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', '像素小螃蟹：' + say);
    G.forEach((row, y) => [...row].forEach((ch, x) => { if (C[ch]) svg.append('rect').attr('x', x * c).attr('y', y * c).attr('width', c).attr('height', c).style('fill', C[ch]); }));
    svg.append('rect').attr('x', 2 * c).attr('y', 0).attr('width', 10 * c).attr('height', 3).style('fill', '#fff').style('opacity', .3);
    if (mood === 'over') [[14, 0], [14, 1], [15, 1]].forEach(([x, y]) => svg.append('rect').attr('x', x * c).attr('y', y * c + 4).attr('width', c).attr('height', c).style('fill', '#29adff'));
    if (mood === 'sleepy') { svg.append('text').attr('x', 13 * c).attr('y', 2 * c).style('font-size', '16px').style('fill', '#fff1e8').text('Z'); svg.append('text').attr('x', 15 * c - 2).attr('y', c).style('font-size', '13px').style('fill', '#fff1e8').text('z'); }
    el.append(mk('div', 'px-say', say));
    if (BEDM) window.PX_BED.cap(svg.node());
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', '戳一下小螃蟹');
    const LINES = mood === 'over'
      ? ['别慌，一天超了不要紧，看一周的平均', '明天主食减一半，油炸先停一停', '多走两千步，能抵掉一点点']
      : mood === 'sleepy'
      ? [`今晚 ${BED} 手机放远一点好吗`, '短视频不会跑，明天再刷也一样', '困了就睡，熬夜会让人更想吃东西']
      : ['今天也要把蛋白质吃够！', '喝口水吧，渴和饿容易搞混', '我是你的像素小螃蟹，负责盯你吃饭', '晚饭记得记上，我来结算', '起来走两圈，经验 +0（但身体会记得）'];
    const EGG = ['别戳啦！', '再戳我就……我就钻回壳里！', '……好吧你赢了，今天陪你一起控卡'];
    el.onclick = () => {
      if (window.PX_BED && window.PX_BED.poke()) return;
      const P = window.PX_POKE = window.PX_POKE || { n: 0, t: 0, i: 0 };
      const now = Date.now(); P.n = now - P.t < 1500 ? P.n + 1 : 1; P.t = now;
      window.PX_SAY(P.n >= 4 ? EGG[Math.min(P.n - 4, EGG.length - 1)] : LINES[(P.i++) % LINES.length]);
    };
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.onclick(); } };
  });
  window.PX_SAY = (text) => {
    const pet = document.querySelector('.px-pet'); if (!pet) return;
    const b = pet.querySelector('.px-say'); if (b) b.textContent = text;
    pet.classList.remove('jump'); void pet.offsetWidth; pet.classList.add('jump');
    setTimeout(() => pet.classList.remove('jump'), 520);
    const rc = pet.getBoundingClientRect();
    if (rc.bottom < 0 || rc.top > window.innerHeight) {
      let t = document.querySelector('.px-toast');
      if (!t) { t = mk('div', 'px-toast'); t.setAttribute('role', 'status'); document.body.append(t); }
      t.textContent = '小螃蟹：' + text; t.hidden = false;
      clearTimeout(window.PX_TOAST_T); window.PX_TOAST_T = setTimeout(() => { t.hidden = true; }, 3500);
    }
  };

  // ---------- quests (ticks are stored in this browser only, via localStorage) ----------
  const Q = [['water', '喝够 8 杯水', '约 2 升'], ['steps', '走够 7000 步', '饭后散步最好'], ['prot', '每餐都有蛋白质', '蛋、奶、肉、豆腐'], ['phone', `${BED} 放下手机`, '为早睡铺路']];
  const qKey = (d) => 'px-quests-' + d;
  const qMem = window.PX_QMEM = window.PX_QMEM || {};
  const qGet = (d) => { try { const v = localStorage.getItem(qKey(d)); if (v) return JSON.parse(v); } catch (e) {} return qMem[d] || {}; };
  const qSet = (d, v) => { qMem[d] = v; try { localStorage.setItem(qKey(d), JSON.stringify(v)); } catch (e) {} };
  const fireworks = () => {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = mk('div', 'px-fw'); const cols = ['#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#ff77a8'];
    [[0.3, 0.35], [0.7, 0.3], [0.5, 0.5]].forEach(([fx, fy], j) => {
      for (let i = 0; i < 16; i++) {
        const p = mk('i'); const ang = i / 16 * Math.PI * 2; const r = 70 + (i % 3) * 25;
        p.style.left = (fx * 100) + '%'; p.style.top = (fy * 100) + '%'; p.style.background = cols[(i + j) % cols.length];
        p.style.setProperty('--dx', Math.round(Math.cos(ang) * r / 8) * 8 + 'px'); p.style.setProperty('--dy', Math.round(Math.sin(ang) * r / 8) * 8 + 'px');
        p.style.animationDelay = (j * 0.25) + 's'; box.append(p);
      }
    });
    document.body.append(box); setTimeout(() => box.remove(), 2000);
  };
  dash.draw('quests', (el) => {
    el.replaceChildren(); const d = selDate() || iso(new Date()); const qv = window.PX_QVIEW ? window.PX_QVIEW(d) : { st: qGet(d), from: {} }; const st = qv.st;
    Q.forEach(([id, name, hint]) => {
      const b = mk('button', 'px-q'); b.type = 'button'; b.setAttribute('aria-pressed', st[id] ? 'true' : 'false');
      const bx = mk('span', 'bx', st[id] ? '✓' : ''); const t = mk('span'); t.append(document.createTextNode(name), mk('small', null, qv.from[id] ? hint + ' · 聊天里记的' : hint));
      b.append(bx, t);
      b.addEventListener('click', () => {
        if (qv.from[id]) { window.PX_SAY('这条你在聊天里跟我说过，已经帮你记上了'); return; }
        const cur = qGet(d); cur[id] = !cur[id]; qSet(d, cur); dash.draw('quests'); dash.draw('quest-count');
        const now = window.PX_QVIEW ? window.PX_QVIEW(d).st : cur; const n = Q.filter(q => now[q[0]]).length;
        if (cur[id] && n === Q.length) { fireworks(); window.PX_SAY('任务全清！今天的你闪闪发光 ★'); }
        else if (cur[id]) window.PX_SAY(`「${name}」完成！还剩 ${Q.length - n} 个`);
      });
      el.append(b);
    });
  });
  dash.draw('quest-count', (el) => { const d = selDate() || iso(new Date()); const st = window.PX_QVIEW ? window.PX_QVIEW(d).st : qGet(d); el.textContent = `${Q.filter(q => st[q[0]]).length}/${Q.length} 完成`; });

  // ---------- game layer: day flags, level, achievements, review ----------
  const mealRows = () => { const d = dash.data('meals'); return d.status === 'ok' ? d.data : []; };
  // A day counts toward calorie/protein goals once it is "closed": it's in the past, or dinner has been logged.
  const dayFlags = () => {
    const all = rows().slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const last = latest(); const ms = mealRows();
    return all.map(r => {
      const ds = String(r.date), k = num(r.kcal), p = num(r.protein_g), sh = num(r.sleep_h), b = toH(r.bedtime, false);
      const closed = isFinite(k) && (ds < last || ms.some(m => String(m.date) === ds && m.meal === 'dinner'));
      return { date: ds, k, p, sh, logged: isFinite(k), hasBed: isFinite(b), closed,
        inK: closed && k <= T.kcalHi, pOK: closed && isFinite(p) && p >= T.protein * 0.9,
        early: isFinite(b) && b <= BEDH, slept7: isFinite(sh) && sh >= T.sleep };
    });
  };
  const streak = (fl, key) => { let best = 0, cur = 0, prev = null;
    fl.forEach(f => { if (f[key]) { const nx = prev ? (() => { const d = D(prev); d.setUTCDate(d.getUTCDate() + 1); return iso(d); })() : null; cur = (prev && nx === f.date) ? cur + 1 : 1; prev = f.date; best = Math.max(best, cur); } else { cur = 0; prev = null; } });
    return best; };
  const count = (fl, key) => fl.filter(f => f[key]).length;
  const xpOf = (fl) => fl.reduce((s, f) => s + (f.logged ? 10 : 5) + (f.inK ? 20 : 0) + (f.pOK ? 10 : 0) + (f.early ? 15 : 0) + (f.slept7 ? 10 : 0), 0);
  const LV = ['新手村村民', '见习冒险者', '自律剑士', '控卡骑士', '作息大师', '传说勇者'];

  dash.draw('level', (el) => {
    el.replaceChildren(); const fl = dayFlags(); if (!fl.length) return;
    const xp = xpOf(fl) + (window.PX_BONUS_XP ? window.PX_BONUS_XP() : 0), lv = Math.floor(xp / 100) + 1, inLv = xp % 100;
    el.append(mk('span', 'px-lvtag', 'Lv.' + lv));
    const bar = mk('span', 'px-xp'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `经验 ${inLv}/100`);
    for (let i = 0; i < 10; i++) { const c = mk('i'); if (i < Math.floor(inLv / 10)) c.className = 'on'; bar.append(c); }
    el.append(bar, mk('span', 'px-lvname', LV[Math.min(lv - 1, LV.length - 1)] + ' · ' + inLv + '/100 XP'));
    el.title = `经验来源：记录一天 +10，热量达标 +20，蛋白质达标 +10，${BED} 前睡 +15，睡够 ${T.sleep} 小时 +10，每日挑战 +15`;
  });

  const ACH = [
    ['✎', '#ffccaa', '初次存档', '记下第一天', fl => [count(fl, 'logged'), 1]],
    ['▲', '#ffa300', '三日连签', '连续 3 天记录饮食', fl => [streak(fl, 'logged'), 3]],
    ['★', '#ffec27', '七日连签', '连续 7 天记录饮食', fl => [streak(fl, 'logged'), 7]],
    ['☾', '#83769c', '满月勇者', '累计记录 30 天', fl => [count(fl, 'logged'), 30]],
    ['✓', '#00e436', '控卡成功', `一天热量不超 ${fmt(T.kcalHi)}`, fl => [count(fl, 'inK'), 1]],
    ['⚡', '#29adff', '控卡三连', '连续 3 天热量不超标', fl => [streak(fl, 'inK'), 3]],
    ['♥', '#ff77a8', '蛋白质战士', '一天蛋白质吃够', fl => [count(fl, 'pOK'), 1]],
    ['◆', '#ff004d', '补给大师', '累计 7 天蛋白质够', fl => [count(fl, 'pOK'), 7]],
    ['☀', '#ffec27', '早睡鸟', `${BED} 前睡一次`, fl => [count(fl, 'early'), 1]],
    ['♪', '#00e436', '早睡一周', `连续 7 晚 ${BED} 前睡`, fl => [streak(fl, 'early'), 7]],
    ['+', '#29adff', '满血复活', `睡够 ${T.sleep} 小时`, fl => [count(fl, 'slept7'), 1]],
    ['♛', '#ffa300', '完美一天', '控卡、蛋白质、早睡同一天全达成', fl => [fl.filter(f => f.inK && f.pOK && f.early).length, 1]]
  ];
  dash.draw('achv-count', (el) => { const fl = dayFlags(); const n = ACH.filter(a => { const [c, g] = a[4](fl); return c >= g; }).length; el.textContent = `已解锁 ${n}/${ACH.length}`; });
  dash.draw('achv', (el) => {
    el.replaceChildren(); const fl = dayFlags();
    ACH.forEach(([ic, col, name, desc, fn]) => {
      const [c, g] = fn(fl); const on = c >= g;
      const a = mk('div', 'px-a'); a.dataset.on = on ? '1' : '0';
      const i = mk('span', 'ic', on ? ic : '?'); i.style.background = col; a.append(i);
      const t = mk('div'); t.append(mk('b', null, name), mk('span', null, on ? desc + ' ✓' : desc + `（${Math.min(c, g)}/${g}）`));
      if (!on && g > 1) { const pg = mk('div', 'pg'); const f = mk('i'); f.style.width = Math.round(Math.min(c, g) / g * 100) + '%'; pg.append(f); t.append(pg); }
      a.append(t); a.setAttribute('aria-label', name + (on ? '，已解锁' : `，未解锁，进度 ${Math.min(c, g)}/${g}`));
      a.tabIndex = 0; a.setAttribute('role', 'button');
      a.onclick = () => window.PX_SAY(on ? `「${name}」已到手！${desc}，干得漂亮` : `「${name}」：${desc}。现在 ${Math.min(c, g)}/${g}，还差 ${g - Math.min(c, g)}`);
      a.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.onclick(); } };
      el.append(a);
    });
  });

  S.rv = S.rv || 'week';
  document.querySelectorAll('[data-rv]').forEach(b => b.addEventListener('click', () => {
    S.rv = b.dataset.rv; document.querySelectorAll('[data-rv]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); dash.draw('review');
  }));
  dash.draw('review', (el) => {
    el.replaceChildren(); const s = selDate(); if (!s) { el.append(mk('p', 'px-empty', '还没有记录。')); return; }
    let a, z, label;
    if (S.rv === 'month') { a = s.slice(0, 7) + '-01'; const d = D(a); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); z = iso(d); label = (+s.slice(5, 7)) + ' 月'; }
    else { a = monday(s); const d = D(a); d.setUTCDate(d.getUTCDate() + 6); z = iso(d); label = a.slice(5).replace('-', '/') + ' - ' + z.slice(5).replace('-', '/'); }
    const allF = dayFlags(); const first = allF.length ? allF[0].date : a;
    const fl = allF.filter(f => f.date >= a && f.date <= z);
    const last = latest(); const end = z < last ? z : last; const from = a > first ? a : first;
    const span = Math.max(1, Math.round((D(end) - D(from)) / 864e5) + 1);
    const closed = fl.filter(f => f.closed), logged = fl.filter(f => f.logged), slp = fl.filter(f => isFinite(f.sh)), bed = fl.filter(f => f.hasBed);
    const avg = (arr, k) => arr.length ? arr.reduce((t, f) => t + f[k], 0) / arr.length : NaN;
    const rate = (arr, k) => arr.length ? arr.filter(f => f[k]).length / arr.length : 0;
    const box = mk('div', 'px-rev');
    let grade = '?', gcol = '#5f574f', score = NaN;
    if (closed.length) {
      score = rate(closed, 'inK') * 40 + rate(closed, 'pOK') * 20 + rate(bed, 'early') * 20 + rate(slp, 'slept7') * 20;
      [[90, 'S', '#ffa300'], [75, 'A', '#00e436'], [60, 'B', '#29adff'], [40, 'C', '#83769c'], [-1, 'D', '#ff004d']].some(([t, g, c]) => { if (score >= t) { grade = g; gcol = c; return true; } return false; });
    }
    const gd = mk('div', 'px-grade'); gd.style.background = gcol; gd.append(document.createTextNode(grade), mk('small', null, isFinite(score) ? Math.round(score) + ' 分' : '待结算'));
    gd.setAttribute('aria-label', '评级 ' + grade);
    const dl = mk('dl', 'px-rl');
    const add = (k, v) => dl.append(mk('dt', null, k), mk('dd', null, v));
    add('范围', label);
    add('打卡', `${logged.length} / ${span} 天`);
    add('平均热量', closed.length ? fmt(Math.round(avg(closed, 'k'))) + ' 千卡' : '—');
    add('热量达标', closed.length ? `${closed.filter(f => f.inK).length} / ${closed.length} 天` : '—');
    add('平均蛋白质', closed.length ? Math.round(avg(closed.filter(f => isFinite(f.p)), 'p')) + ' 克' : '—');
    add('平均睡眠', slp.length ? d3.format('.1f')(avg(slp, 'sh')) + ' 小时' : '—');
    add(`${BED} 前睡`, bed.length ? `${bed.filter(f => f.early).length} / ${bed.length} 晚` : '—');
    if (closed.length >= 2) { const best = closed.slice().sort((p, q) => Math.abs(p.k - MID) - Math.abs(q.k - MID))[0]; add('最稳一天', `${+best.date.slice(5, 7)}/${+best.date.slice(8)}，${fmt(best.k)} 千卡`); }
    let tip = '这段时间还没有吃完一整天的记录，晚饭记上就会结算。';
    if (closed.length) {
      const w = [['inK', rate(closed, 'inK'), '热量是最大短板：主食减到一拳，油炸和含糖饮料先停。'], ['pOK', rate(closed, 'pOK'), '蛋白质常常不够：每餐加一份蛋、奶、豆腐或瘦肉。'], ['early', bed.length ? rate(bed, 'early') : 1, `睡得太晚：先把入睡提前一点，手机 ${BED} 放远。`], ['slept7', slp.length ? rate(slp, 'slept7') : 1, `睡不够 ${T.sleep} 小时：晚睡就别早起太多，午间补 20 分钟。`]].sort((p, q) => p[1] - q[1])[0];
      tip = w[1] >= 0.8 ? '各项都不错，保持这个节奏就行。' : w[2];
    }
    dl.append(mk('div', 'px-rtip', tip));
    box.append(gd, dl); el.append(box);
  });

  // ---------- today's panels ----------
  window.PX_API = { T, fmt, mk, D, iso, toH, rows, mealRows, latest, selDate, dayFlags, pick, qGet, qSet };

  dash.draw('tgt', (el) => { const v = T[el.dataset.k]; el.textContent = v == null ? '—' : fmt(v); });
  dash.draw('ideal', (el) => { el.textContent = `理想 ${BED}-${WAKE}`; });

  dash.draw('daychip', (el) => {
    const s = selDate(); if (!s) { el.textContent = '—'; return; }
    const d = D(s); el.textContent = d3.utcFormat('%m/%d')(d) + ' 周' + '日一二三四五六'[d.getUTCDay()];
  });

  dash.draw('week', (el) => {
    el.replaceChildren();
    const s = selDate(); if (!s) return;
    const start = S.week || monday(s);
    const by = new Map(rows().map(r => [String(r.date), r]));
    const open = new Set(dayFlags().filter(f => f.logged && !f.closed).map(f => f.date));
    for (let i = 0; i < 7; i++) {
      const d = D(start); d.setUTCDate(d.getUTCDate() + i); const ds = iso(d); const r = by.get(ds);
      const b = mk('button', 'px-day'); b.type = 'button';
      b.setAttribute('aria-pressed', ds === s ? 'true' : 'false');
      const k = r ? num(r.kcal) : NaN;
      const isOpen = open.has(ds) && k <= T.kcalHi;
      const st = mk('span', 'st', isFinite(k) ? (k > T.kcalHi ? '超' : isOpen ? '…' : '✓') : r ? '·' : '');
      if (isFinite(k)) st.style.color = k > T.kcalHi ? '#ff004d' : isOpen ? '#5f574f' : '#008751';
      b.append(mk('span', 'w', '一二三四五六日'[i]), mk('span', 'n', d.getUTCDate()), st);
      b.setAttribute('aria-label', `${d.getUTCMonth() + 1}月${d.getUTCDate()}日` + (isFinite(k) ? `，${k} 千卡` + (k > T.kcalHi ? '，超标' : isOpen ? '，还没结算' : '，达标') : r ? '，只有睡眠记录' : '，没有记录'));
      if (r) b.addEventListener('click', () => { pick(ds); if (window.PX_RECAP) window.PX_SAY(window.PX_RECAP(ds)); }); else b.disabled = true;
      el.append(b);
    }
  });

  dash.draw('mv', (el) => {
    const r = selRow(); const v = r ? num(r[el.dataset.f]) : NaN;
    el.textContent = isFinite(v) ? fmt(v) : '—';
  });

  dash.draw('chip', (el) => {
    const r = selRow(); const v = r ? num(r[el.dataset.f]) : NaN; const t = T[el.dataset.k]; const u = el.dataset.u;
    const s = state(v, t, el.dataset.dir); el.dataset.s = s;
    el.textContent = s === 'none' ? '' : s === 'bad' ? '▲ 超出 ' + fmt(Math.round(v - t)) + ' ' + u : s === 'warn' ? '▼ 还差 ' + fmt(Math.round(t - v)) + ' ' + u : '✓ 达标';
  });

  // segmented "health bar": 25 cells, red cells = over the target
  dash.draw('meter', (el) => {
    el.replaceChildren();
    const r = selRow(); const v = r ? num(r[el.dataset.f]) : NaN; const t = T[el.dataset.k]; const dir = el.dataset.dir;
    const N = 25, gap = 3;
    const W0 = Math.max(200, el.clientWidth);
    const cw = Math.max(4, Math.floor((W0 - 8 - (N - 1) * gap) / N));
    const W = N * cw + (N - 1) * gap + 8, ch = 20, H = ch + 8 + 20;
    const max = Math.max(t * 1.25, isFinite(v) ? v : 0);
    const step = max / N;
    const filled = isFinite(v) ? Math.min(N, Math.round(v / step)) : 0;
    const tc = Math.round(t / step);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
      .attr('aria-label', isFinite(v) ? `${fmt(v)}，目标 ${fmt(t)}` + (v > t ? `，超出 ${fmt(Math.round(v - t))}` : '') : '还没有数据');
    svg.append('rect').attr('x', 0).attr('y', 0).attr('width', W).attr('height', ch + 8).style('fill', '#000');
    const s = state(v, t, dir);
    const base = dir === 'min' ? (s === 'good' ? '#00e436' : '#ffec27') : (el.dataset.c || '#29adff');
    for (let i = 0; i < N; i++) {
      let c = '#5f574f';
      if (i < filled) c = (dir === 'max' && i >= tc) ? '#ff004d' : base;
      const x = 4 + i * (cw + gap);
      svg.append('rect').attr('x', x).attr('y', 4).attr('width', cw).attr('height', ch).style('fill', c);
      if (i < filled) svg.append('rect').attr('x', x).attr('y', 4).attr('width', cw).attr('height', 4).style('fill', '#fff').style('opacity', .35);
    }
    const tx = 4 + tc * (cw + gap) - Math.ceil(gap / 2) - 1;
    svg.append('rect').attr('x', tx).attr('y', 0).attr('width', 3).attr('height', ch + 8).style('fill', '#fff1e8');
    svg.append('rect').attr('x', tx - 3).attr('y', ch + 10).attr('width', 9).attr('height', 3).style('fill', '#1d2b53');
    const lx = Math.min(Math.max(tx + 1, 30), W - 30);
    svg.append('text').attr('x', lx).attr('y', H - 1).attr('text-anchor', 'middle').style('font-size', '13px').style('fill', '#1d2b53').text('目标 ' + fmt(t));
  });

  dash.draw('verdict', (el) => {
    const r = selRow(); const k = r ? num(r.kcal) : NaN;
    if (!r) { el.textContent = ''; return; }
    if (!isFinite(k)) { el.textContent = '这一天还没记饮食，把三餐写进 data/meals.csv（或交给 AI 助手）就会补上。'; return; }
    if (k > T.kcalHi) el.textContent = '红格子是超出上限的部分。第二天主食和油炸收一收。';
    else if (k < T.kcalLo) el.textContent = '还能吃 ' + fmt(Math.round(T.kcalHi - k)) + ' 千卡。优先把蛋白质吃够。';
    else el.textContent = '正好在目标区间里，保持住。';
  });

  dash.draw('sleepdur', (el) => {
    const r = selRow(); const v = r ? num(r.sleep_h) : NaN;
    el.replaceChildren();
    if (!isFinite(v)) { el.textContent = '—'; return; }
    const t = Math.round(v * 60), h = Math.floor(t / 60), m = t % 60;
    el.append(document.createTextNode(String(h)), mk('span', 'px-unit', '小时'));
    if (m) el.append(document.createTextNode(' ' + m), mk('span', 'px-unit', '分'));
  });

  dash.draw('sleepchip', (el) => {
    const r = selRow(); const b = r ? toH(r.bedtime, false) : NaN;
    if (!isFinite(b)) { el.dataset.s = 'none'; el.textContent = ''; return; }
    const late = Math.round((b - BEDH) * 60);
    if (late > 0) { el.dataset.s = late > 60 ? 'bad' : 'warn'; el.textContent = '▲ 晚睡 ' + (late >= 60 ? Math.floor(late / 60) + ' 小时' + (late % 60 ? ' ' + late % 60 + ' 分' : '') : late + ' 分'); }
    else { el.dataset.s = 'good'; el.textContent = '✓ 准时入睡'; }
  });

  dash.draw('sstats', (el) => {
    el.replaceChildren(); const r = selRow();
    const add = (lab, val) => { const d = mk('div'); d.append(mk('span', null, lab), mk('b', null, val)); el.append(d); };
    add('入睡', r && r.bedtime ? r.bedtime : '—');
    add('起床', r && r.wake ? r.wake : '—');
    add('理想', `${BED}-${WAKE}`);
  });

  // 30 half-hour cells from 21:00 to 12:00; purple = asleep, yellow underline = ideal window
  const sleepCells = (svg, b, w, x0, y0, cw, ch, gap) => {
    for (let i = 0; i < 30; i++) {
      const a = 21 + i / 2, z = a + 0.5;
      const ov = Math.max(0, Math.min(z, w) - Math.max(a, b));
      const x = x0 + i * (cw + gap);
      svg.append('rect').attr('x', x).attr('y', y0).attr('width', cw).attr('height', ch).style('fill', ov >= 0.25 ? '#83769c' : '#c2c3c7');
      if (a >= BEDH && z <= WAKEH) svg.append('rect').attr('x', x).attr('y', y0 + ch + 2).attr('width', cw).attr('height', 3).style('fill', '#ffec27');
    }
  };

  dash.draw('sleep-tl', (el) => {
    el.replaceChildren(); const r = selRow();
    const W0 = Math.max(260, el.clientWidth), gap = 2;
    const cw = Math.max(4, Math.floor((W0 - 8 - 29 * gap) / 30));
    const W = 30 * cw + 29 * gap + 8, ch = 24, H = ch + 8 + 6 + 18;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', r && r.bedtime ? `${r.bedtime} 入睡，${r.wake} 起床` : '睡眠时间轴');
    svg.append('rect').attr('x', 0).attr('y', 0).attr('width', W).attr('height', ch + 8).style('fill', '#000');
    const b = r ? toH(r.bedtime, false) : NaN, w = r ? toH(r.wake, true) : NaN;
    sleepCells(svg, isFinite(b) ? b : 99, isFinite(w) ? w : 0, 4, 4, cw, ch, gap);
    [0, 6, 12, 18, 24, 30].forEach(i => svg.append('text').attr('x', Math.min(Math.max(4 + i * (cw + gap) - 1, 14), W - 14)).attr('y', H - 2).attr('text-anchor', 'middle').style('font-size', '13px').style('fill', '#1d2b53').text(String((21 + i / 2) % 24).padStart(2, '0') + ':00'));
  });

  dash.draw('meal-list', (el) => {
    const d = dash.data('meals'); el.replaceChildren();
    if (d.status === 'error') { el.append(mk('p', 'px-empty', '记录没加载出来。')); return; }
    if (d.status !== 'ok') return;
    const s = selDate();
    const list = d.data.filter(r => String(r.date) === s).sort((a, b) => ORDER.indexOf(a.meal) - ORDER.indexOf(b.meal));
    if (!list.length) { el.append(mk('p', 'px-empty', '这一天还没有餐食记录。')); return; }
    list.forEach(r => {
      const row = mk('div', 'px-row'); const mid = mk('div');
      const tag = mk('span', 'px-rt', MEAL[r.meal] || String(r.meal)); tag.style.background = MC[r.meal] || '#5f574f';
      mid.append(tag);
      // "麦当劳:汉堡,薯条" -> "汉堡、薯条"
      const foods = String(r.foods ?? '').replace(/^[^:：]+[:：]/, '').split(/[,，、]/).map(x => x.trim()).filter(Boolean).join('、');
      mid.append(mk('div', 'px-rs', foods));
      const mac = mk('div', 'px-rm');
      [['protein_g', '蛋白质'], ['carb_g', '碳水'], ['fat_g', '脂肪']].forEach(([f, lab], i) => {
        if (i) mac.append(document.createTextNode('  '));
        mac.append(document.createTextNode(lab + ' '));
        mac.append(mk('b', null, isFinite(num(r[f])) ? fmt(num(r[f])) : '—'), document.createTextNode('克'));
      });
      mid.append(mac);
      const k = mk('div', 'px-rk');
      k.append(mk('b', null, isFinite(num(r.kcal)) ? fmt(num(r.kcal)) : '—'), mk('span', null, '千卡'));
      row.append(mid, k); el.append(row);
    });
  });

  dash.draw('kcal-chart', (el) => {
    const d = dash.data('daily'); el.replaceChildren();
    if (d.status === 'error') { el.append(mk('p', 'px-empty', '这张图没加载出来。')); return; }
    if (d.status !== 'ok') return;
    const data = d.data.map(r => ({ date: String(r.date), k: num(r.kcal) })).filter(r => isFinite(r.k)).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
    if (!data.length) { el.append(mk('p', 'px-empty', '还没有热量记录。')); return; }
    const W = Math.max(260, el.clientWidth), H = 200, m = { t: 24, r: 4, b: 22, l: 4 };
    const dates = data.map(r => r.date);
    while (dates.length < 7) { const t = D(dates[dates.length - 1]); t.setUTCDate(t.getUTCDate() + 1); dates.push(iso(t)); }
    const x = d3.scaleBand().domain(dates).range([m.l, W - m.r]).padding(.3);
    const ymax = Math.max(T.kcalHi * 1.2, d3.max(data, r => r.k) * 1.1);
    const y = d3.scaleLinear().domain([0, ymax]).range([H - m.b, m.t]);
    const blk = 8;
    const q = (k) => Math.max(blk, Math.round((y(0) - y(k)) / blk) * blk);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', '每天热量像素柱状图，黄线是上限');
    svg.append('rect').attr('x', m.l).attr('y', y(0)).attr('width', W - m.l - m.r).attr('height', 4).style('fill', '#1d2b53');
    const bw = Math.max(8, Math.floor(Math.min(x.bandwidth(), 32) / 4) * 4);
    const tip = mk('div', 'px-tip'); tip.hidden = true; el.append(tip);
    const g = svg.append('g').selectAll('g').data(data).join('g').style('cursor', 'pointer')
      .on('click', (ev, r) => pick(r.date))
      .on('pointerenter pointermove', (ev, r) => { tip.hidden = false; tip.textContent = `${r.date.slice(5)} ${fmt(r.k)} 千卡`; const [px, py] = d3.pointer(ev, el); tip.style.left = Math.min(px + 10, el.clientWidth - 130) + 'px'; tip.style.top = Math.max(0, py - 36) + 'px'; })
      .on('pointerleave', () => { tip.hidden = true; });
    g.each(function (r) {
      const gg = d3.select(this); const x0 = Math.round(x(r.date) + (x.bandwidth() - bw) / 2); const h = q(r.k); const top = y(0) - h;
      const col = r.k > T.kcalHi ? '#ff004d' : '#00e436';
      gg.append('rect').attr('x', x0 - 3).attr('y', top - 3).attr('width', bw + 6).attr('height', h + 3).style('fill', '#000');
      for (let yy = 0; yy < h; yy += blk) gg.append('rect').attr('x', x0).attr('y', top + yy).attr('width', bw).attr('height', blk - 2).style('fill', col).style('opacity', r.date === selDate() ? 1 : .6);
      gg.append('text').attr('x', x0 + bw / 2).attr('y', top - 8).attr('text-anchor', 'middle').style('font-size', '13px').style('fill', '#1d2b53').text(fmt(r.k));
    });
    const yh = Math.round(y(T.kcalHi));
    for (let xx = m.l; xx < W - m.r; xx += 12) svg.append('rect').attr('x', xx).attr('y', yh - 1).attr('width', 6).attr('height', 3).style('fill', '#ffa300');
    svg.append('g').selectAll('text.d').data(dates).join('text').attr('x', d => x(d) + x.bandwidth() / 2).attr('y', H - 4).attr('text-anchor', 'middle').style('font-size', '13px').style('fill', '#5f574f').text(d => +d.slice(8) + '日');
  });

  dash.draw('sleep-chart', (el) => {
    const d = dash.data('daily'); el.replaceChildren();
    if (d.status === 'error') { el.append(mk('p', 'px-empty', '这张图没加载出来。')); return; }
    if (d.status !== 'ok') return;
    const data = d.data.map(r => ({ date: String(r.date), b: toH(r.bedtime, false), w: toH(r.wake, true), h: num(r.sleep_h) })).filter(r => isFinite(r.b) && isFinite(r.w)).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
    if (!data.length) { el.append(mk('p', 'px-empty', '还没有睡眠记录。')); return; }
    const W0 = Math.max(260, el.clientWidth), lab = 40, right = 48, gap = 2;
    const cw = Math.max(3, Math.floor((W0 - lab - right - 29 * gap) / 30));
    const W = lab + 30 * cw + 29 * gap + right, rowH = 30, ch = 16;
    const H = rowH * data.length + 20;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', '每晚睡眠，一格半小时');
    data.forEach((r, j) => {
      const y0 = j * rowH + 4;
      const gg = svg.append('g').style('cursor', 'pointer').style('opacity', r.date === selDate() ? 1 : .65).on('click', () => pick(r.date));
      gg.append('text').attr('x', 0).attr('y', y0 + ch - 2).style('font-size', '13px').style('fill', '#1d2b53').text(+r.date.slice(8) + '日');
      sleepCells(gg, r.b, r.w, lab, y0, cw, ch, gap);
      gg.append('text').attr('x', W - right + 6).attr('y', y0 + ch - 2).style('font-size', '13px').style('fill', '#1d2b53').text(d3.format('.1f')(isFinite(r.h) ? r.h : r.w - r.b) + 'h');
    });
    [0, 6, 12, 18, 24, 30].forEach(i => svg.append('text').attr('x', Math.min(lab + i * (cw + gap), W - right - 14)).attr('y', H - 2).attr('text-anchor', 'middle').style('font-size', '13px').style('fill', '#5f574f').text(String((21 + i / 2) % 24).padStart(2, '0')));
  });
})();
