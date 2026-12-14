/*
 * app.js — every panel of the dashboard.
 * Each panel is an element with data-draw="name" in index.html; the functions below draw them
 * from dash.data('daily') and dash.data('meals') (see js/dash.js). Targets come from js/config.js.
 */
window.PX_STATE = { page: 'day', rv: 'day' };

(function () {
  const T = window.PX_T, MEAL = window.PX_MEAL, MC = window.PX_MC, ORDER = window.PX_ORDER, S = window.PX_STATE;
  const fmt = d3.format(',');
  const num = (v) => (v == null || v === '') ? NaN : Number(v);
  const proteinMin = +(T.protein * .9).toFixed(4);
  const passMark = key => key === 'protein' ? proteinMin : T[key];
  const proteinGap = value => fmt(+(proteinMin - value).toFixed(4));
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const rows = () => { const d = dash.data('daily'); return d.status === 'ok' ? d.data : []; };
  const latest = () => rows().map(r => String(r.date)).sort().pop() || null;
  const localISO = d3.timeFormat('%Y-%m-%d');
  const today = () => localISO(new Date());
  const mealRows = () => { const d = dash.data('meals'); return d.status === 'ok' ? d.data : []; };
  const latestRecord = now => d3.max([...rows(), ...mealRows()], r => r.date <= now ? r.date : undefined);
  function selDate() {
    const now = today();
    if (S.sel === undefined && !['daily', 'meals'].some(k => dash.data(k).status === 'loading')) {
      const last = latestRecord(now);
      S.sel = last && last !== now ? last : null;
    }
    return S.sel || now;
  }
  const isToday = () => selDate() === today();
  const nutrients = ['kcal', 'protein_g', 'carb_g', 'fat_g'];
  function rowFor(date) {
    const daily = rows().find(r => r.date === date);
    const missing = nutrients.filter(k => !Number.isFinite(num(daily?.[k])));
    if (!missing.length) return daily;
    const meals = mealRows().filter(r => r.date === date);
    if (!meals.length) return daily || null;
    const row = { date, ...daily };
    for (const key of missing) {
      const values = meals.map(r => num(r[key])).filter(Number.isFinite);
      if (values.length) row[key] = +d3.sum(values).toFixed(2);
    }
    return row;
  }
  const selRow = () => rowFor(selDate());
  const D = (s) => new Date(s + 'T00:00:00Z');
  const iso = d3.utcFormat('%Y-%m-%d');
  const monday = (s) => { const d = D(s); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return iso(d); };
  function clearEffects() {
    document.querySelectorAll('.px-dust,.px-fly,.px-ftxt,.px-fw,.px-secret').forEach(el => el.remove());
    const toast = document.querySelector('.px-toast');
    if (toast) toast.hidden = true;
  }
  function pick(date) {
    clearEffects();
    if (date !== selDate()) setBonfire(false);
    S.sel = date === today() ? null : date;
    dash.redraw();
    if (S.page !== 'stats' && S.page !== 'home' && window.PX_RECAP) window.PX_SAY(window.PX_RECAP(date));
  }
  const pages = document.querySelectorAll('.px-page');
  const nav = document.querySelectorAll('.px-nav [data-go]');
  function showPage(name) {
    S.page = name;
    pages.forEach(page => { page.hidden = page.id !== name; });
    nav.forEach(button => button.setAttribute('aria-pressed', button.dataset.go === name));
    document.querySelector('#week').hidden = name === 'home';
    clearEffects();
    window.scrollTo(0, 0);
    dash.redraw();
    if (name === 'stats') document.querySelector('[data-draw="unlocked"]').hidden = true;
    if (name === 'home') gust();
  }
  document.querySelectorAll('[data-go]').forEach(button => {
    button.onclick = () => showPage(button.dataset.go);
  });
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function moment(host, style, length = 2200) {
    host.querySelector(':scope > .px-secret')?.remove();
    const layer = mk('span', 'px-secret');
    layer.style.cssText = 'position:absolute;pointer-events:none;inset:0;overflow:hidden;' + style;
    host.append(layer);
    setTimeout(() => layer.remove(), length);
    return layer;
  }
  function captureFlag(id) {
    const bar = document.querySelector('#quests .px-bar');
    const point = 'ABCD'[Q.findIndex(q => q[0] === id)];
    const banner = moment(bar, '', 3100);
    banner.classList.add('px-capture');
    banner.dataset.captured = id;
    const rect = bar.getBoundingClientRect();
    const dock = document.querySelector('.px-nav').getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight || (rect.top < dock.bottom && rect.bottom > dock.top)) {
      banner.classList.add('floating');
    }
    banner.setAttribute('role', 'status');
    const pole = mk('span', 'px-pole');
    pole.setAttribute('aria-hidden', 'true');
    pole.append(mk('i'));
    const captured = point + ' 点已占领';
    const caption = mk('span', null, still() ? captured : '正在占领 ' + point + ' 点');
    const branch = mk('span', 'px-branch');
    branch.innerHTML = '<svg viewBox="0 0 58 32" aria-hidden="true"><path d="M5 16H19L31 4H53M19 16L31 28H53M19 16H43" fill="none" stroke="#5b7ca8" stroke-width="2"/><path class="route" d="M5 16H19L31 4H53" fill="none" stroke="#82efff" stroke-width="2"/><path fill="#6c87aa" d="M41 13h6v6h-6zM50 25h6v6h-6z"/><path fill="#b9faff" d="M1 13h7v7H1zM16 13h6v6h-6zM49 0h8v8h-8z"/></svg>';
    banner.append(pole, caption, branch);
    if (!still()) setTimeout(() => { caption.textContent = captured; }, 1200);
  }
  function gust() {
    if (still()) return;
    const sky = moment(document.querySelector('#top'), 'z-index:-1;', 1900);
    const width = sky.clientWidth;
    for (let i = 0; i < 14; i++) {
      const leaf = mk('i');
      const y = 34 + (i * 17) % 52;
      const color = ['#fff6c2','#ffce47','#ee8437'][i % 3];
      leaf.style.cssText = `position:absolute;top:${y}%;width:12px;height:8px;background:${color};clip-path:polygon(0 50%,25% 50%,25% 25%,50% 25%,50% 0,100% 0,100% 50%,75% 50%,75% 75%,50% 75%,50% 100%,0 100%)`;
      const timing = {duration:1100 + i % 3 * 100, delay:i * 32, easing:'steps(52)', fill:'both'};
      sky.append(leaf);
      leaf.animate({transform:[
        'translateX(-18px)',
        `translate(${width*.48}px,${i % 2 ? -24 : 14}px) rotate(135deg)`,
        `translate(${width}px,-6px) rotate(315deg)`
      ]}, timing);
      if (i % 4 === 0) {
        const breeze = mk('i');
        breeze.style.cssText = `position:absolute;top:${y}%;height:2px;width:15%;background:#fffadaac;box-shadow:-16px 4px #fffee888`;
        sky.append(breeze);
        breeze.animate({transform:['translateX(-120%)', `translate(${width*.26}px,14px)`, `translate(${width+18}px,-6px)`]}, timing);
      }
    }
  }
  const chaseLines = [
    ['我横着走也算逆行吗？', '警官，我没超速！', '八条腿也要驾照吗？'],
    ['怎么还叫了增援？', '前后夹击？我往旁边走！', '我只偷吃了一粒米！'],
    ['谁开直升机送外卖？', '空中交警也查步数？', '连天上都有眼线！'],
    ['快躲到日历后面！', '我有钳，没欠钱！', '头顶那束光好亮！'],
    ['五星好评，怎么还追？', '再点天上要堵车啦。', '我才是这条街的横行霸主！', '说好的文明出行呢？', '我先回矿洞避一避。']
  ];
  const helicopter = '<svg viewBox="0 0 25 12" aria-hidden="true"><path fill="#27263d" d="M9 1h1v2H9zM6 3h8v1h2v1h6V3h2v4h-9v2H5V8H3V6h1V5h2zM6 9h1v2h5V9h1v2h2v1H3v-1h3z"/><path fill="#82dbef" d="M6 4h3v3H5V5h1zM10 4h3v2h-3z"/><path fill="#ff5748" d="M22 2h2v2h-2z"/><path fill="#fff585" d="M3 8h2v1H3z"/></svg>';
  function patrolCar(van) {
    const roof = van ? 'M6 3h18v5H4V5h2z' : 'M10 3h10v2h3v3H6V6h2V5h2z';
    const glass = van ? 'M7 4h5v3H5V6h2zm7 0h4v3h-4zm6 0h3v3h-3z' : 'M11 4h3v3H8V6h3zm5 0h3v2h2v1h-5z';
    return `<svg viewBox="0 0 29 15" aria-hidden="true">
      <path fill="#222541" d="${roof}M2 7h24v1h2v5H0V9h2z"/>
      <path fill="#98dcf5" d="${glass}"/>
      <path fill="#fff8db" d="M9 8h10v4H9zM1 9h3v2H1z"/>
      <path fill="#f6ae32" d="M13 8h2v3h-2zM0 10h2v1H0z"/>
      <path fill="#101123" d="M4 11h5v4H4zM20 11h5v4h-5z"/>
      <path fill="#a6b2ce" d="M5 12h3v2H5zM21 12h3v2h-3z"/>
      <path class="siren-red" fill="#ff3d38" d="M12 1h3v2h-3zM26 9h2v2h-2z"/>
      <path class="siren-blue" fill="#398cff" d="M15 1h3v2h-3z"/>
    </svg>`;
  }
  const traffic = { car: 0, heli: 0 };
  function dispatchVehicle(kind, art, lane = 0) {
    const sky = document.querySelector('.px-air');
    const vehicle = mk('span', 'px-' + kind);
    vehicle.innerHTML = art;
    sky.append(vehicle);
    const now = performance.now(), duration = kind === 'car' ? 2350 : 3000;
    const delay = Math.max(0, traffic[kind] - now);
    const width = sky.clientWidth, size = vehicle.offsetWidth;
    traffic[kind] = now + delay + duration * (size + 8) / (width + size);
    const animation = vehicle.animate({ transform: [
      `translate(${width}px,${lane}px)`,
      `translate(${(width-size)/2}px,${kind === 'car' ? -1 : lane-5}px)`,
      `translate(${-size}px,${lane}px)`
    ] }, { duration, delay, easing:'steps(120)', fill:'both' });
    animation.onfinish = animation.oncancel = () => vehicle.remove();
    return vehicle;
  }
  let wanted = 0, lastTap = 0;
  const quips = chaseLines.map(() => 0);
  function chase(pet) {
    const now = performance.now();
    const bubble = pet.querySelector('.px-say');
    let line = bubble.querySelector('.px-chase');
    const previous = line && now - lastTap <= 6000 ? wanted : 0;
    wanted = Math.min(previous + 1, 5);
    lastTap = now;
    if (!line) {
      line = mk('span', 'px-secret px-chase');
      line.append(mk('span'), mk('span'));
      bubble.append(line);
    }
    const index = wanted - 1, lines = chaseLines[index];
    line.firstChild.textContent = '★'.repeat(wanted) + '☆'.repeat(5 - wanted);
    line.firstChild.setAttribute('aria-label', wanted + ' 星');
    line.lastChild.textContent = lines[quips[index]++ % lines.length];
    clearTimeout(line.timer);
    line.timer = setTimeout(() => line.remove(), 6000);
    if (still()) return;
    if (wanted === 2) dispatchVehicle('car', patrolCar(false));
    if (wanted < 5) dispatchVehicle('car', patrolCar(wanted === 2 || wanted === 4));
    if (wanted >= 3) {
      const heli = dispatchVehicle('heli', helicopter, [0, -7, 6][quips[index] % 3]);
      if (wanted >= 4) heli.classList.add('searching');
      if (wanted === 5 && previous < 5) dispatchVehicle('heli', helicopter, 6);
    }
  }
  const sleep = document.querySelector('#sleep');
  sleep.ontoggle = () => { if (sleep.open) dash.draw('sleep-tl'); };
  const bonfire = document.querySelector('.px-bonfire');
  function setBonfire(lit) {
    bonfire.setAttribute('aria-pressed', lit);
    bonfire.setAttribute('aria-label', lit ? '篝火已点燃，重温点燃动画' : '点燃篝火');
    if (!lit) document.querySelector('.px-lit')?.remove();
  }
  bonfire.onclick = () => {
    if (document.querySelector('.px-lit')) return;
    setBonfire(true);
    const sign = moment(document.body, 'position:fixed;inset:48% 0 auto;', 2600);
    sign.classList.add('px-lit');
    sign.setAttribute('role', 'status');
    sign.append(mk('span', null, '篝火已点燃'), mk('small', null, 'BONFIRE LIT'));
  };
  document.querySelector('.px-return').onclick = () => pick(today());
  let lastDay = today();
  function rollover() {
    if (lastDay === today()) return;
    lastDay = today();
    if (!S.sel) setBonfire(false);
    if (S.sel === lastDay) S.sel = null;
    dash.redraw();
  }
  document.addEventListener('visibilitychange', rollover);
  setInterval(rollover, 30000);
  // clock time -> hours on a 21:00..36:00 line (times before noon count as "after midnight")
  const toH = (s, morning) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(s || '')); if (!m) return NaN; let h = +m[1] + (+m[2]) / 60; if (morning || h < 12) h += 24; return h; };
  const hm = (h) => { const t = Math.round(h * 60) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const BED = hm(T.bed), WAKE = hm(T.wake), BEDH = T.bed < 12 ? T.bed + 24 : T.bed, WAKEH = T.wake + 24;
  const MID = (T.kcalLo + T.kcalHi) / 2;
  const state = (v, t, dir) => !isFinite(v) ? 'none' : dir === 'max' ? (v > t ? 'bad' : 'good') : (v >= t ? 'good' : 'warn');

  function savedDates() {
    const dates = new Set([today(), ...rows().map(r => r.date), ...mealRows().map(r => r.date)]);
    dash.data('checkins')?.data?.forEach(r => dates.add(r.date));
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const match = /^px-(?:water|quests|chal)-(\d{4}-\d{2}-\d{2})$/.exec(localStorage.key(i));
        if (match) dates.add(match[1]);
      }
    } catch {}
    return [...dates].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  }
  function setArrow(selector, candidates, s) {
    const button = document.querySelector(selector);
    button.disabled = !candidates.length;
    if (button.disabled) { button.onclick = null; return; }
    const week = monday(candidates[0]);
    const days = candidates.filter(d => monday(d) === week);
    const offset = d => (D(d).getUTCDay() + 6) % 7;
    const dist = d => Math.abs(offset(d) - offset(s));
    button.onclick = () => pick(days.sort((a, b) => dist(a) - dist(b))[0]);
  }

  // ---------- mascot: a little pixel crab whose mood follows the selected day ----------
  dash.draw('mascot', (el) => {
    el.replaceChildren();
    const r = selRow(); const k = r ? num(r.kcal) : NaN; const b = r ? toH(r.bedtime, false) : NaN;
    const late = isFinite(b) && b - BEDH > 1;
    let mood = 'none', say = '新的一天，从第一条记录开始！';
    if (isFinite(k) && k > T.kcalHi) { mood = 'over'; say = `多了 ${fmt(Math.round(k - T.kcalHi))} 千卡，看看周报吧。`; }
    else if (late) { mood = 'sleepy'; say = '昨晚睡得有点晚，今晚早点休息吧。'; }
    else if (isFinite(k)) {
      mood = 'happy';
      const p = num(r.protein_g);
      say = p < proteinMin ? `蛋白质还差 ${proteinGap(p)} 克达标。` : '饮食记录更新啦，点我聊聊天！';
    }
    if (!isToday()) say = window.PX_RECAP ? window.PX_RECAP(selDate()) : '正在回看存档。';
    if (S.page === 'home') say = '选个地方安家吧！';
    const BEDM = isToday() && S.page !== 'home' && window.PX_BED ? window.PX_BED.mode() : null;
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
    const bubble = mk('div', 'px-say');
    bubble.setAttribute('aria-live', 'polite');
    el.append(bubble);
    speak(el, say);
    if (BEDM) window.PX_BED.cap(svg.node());
    el.tabIndex = 0; el.setAttribute('role', 'button');
    const LINES = mood === 'over'
      ? ['一天的数据只是一个小格子，去看看整周吧。', '要不要看看本周战绩？', '我横着走，也算步数吗？']
      : mood === 'sleepy'
      ? [`今晚 ${BED} 手机放远一点好吗`, '短视频不会跑，明天再刷也一样', '困了就睡，熬夜会让人更想吃东西']
      : ['今天也要把蛋白质吃够！', '喝口水吧，渴和饿容易搞混', '我是你的像素小螃蟹，负责盯你吃饭', '晚饭记得记上，我来结算', '起来走两圈，经验 +0（但身体会记得）'];
    const EGG = ['别戳啦！', '再戳我就……我就钻回壳里！', '……好吧你赢了，今天陪你一起控卡'];
    let taps = 0, previousTap = 0;
    function poke(body) {
      const time = performance.now();
      taps = body ? (time - previousTap <= 600 ? taps + 1 : 1) : 0;
      previousTap = time;
      if (body && (taps >= 3 || bubble.querySelector('.px-chase'))) {
        chase(el);
        return;
      }
      if (el.lines.length && (!body || !isToday())) { nextLine(el); return; }
      if (BEDM && window.PX_BED.poke()) return;
      if (!isToday() && S.page !== 'home') { window.PX_SAY(window.PX_RECAP(selDate())); return; }
      const P = window.PX_POKE = window.PX_POKE || { n: 0, t: 0, i: 0 };
      const now = Date.now(); P.n = now - P.t < 1500 ? P.n + 1 : 1; P.t = now;
      window.PX_SAY(P.n >= 4 ? EGG[Math.min(P.n - 4, EGG.length - 1)] : LINES[(P.i++) % LINES.length]);
    }
    el.onclick = event => poke(!!event.target.closest('svg'));
    el.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) poke(!el.lines.length);
      }
    };
  });
  function nextLine(pet) {
    const bubble = pet.querySelector('.px-say');
    bubble.textContent = pet.lines.shift();
    pet.querySelector('svg').setAttribute('aria-label', '像素小螃蟹：' + bubble.textContent);
    bubble.dataset.more = pet.lines.length ? '1' : '0';
    pet.setAttribute('aria-label', pet.lines.length ? '小螃蟹，下一句' : '戳一下小螃蟹');
  }
  function speak(pet, text) {
    pet.lines = [];
    let line = '';
    for (const part of text.match(/[^。！？；，]+[。！？；，]?/g) || [text]) {
      if (line && (line + part).length > 22) { pet.lines.push(line); line = ''; }
      line += part.trim();
      while (line.length > 22) { pet.lines.push(line.slice(0, 22)); line = line.slice(22); }
    }
    if (line) pet.lines.push(line);
    nextLine(pet);
  }
  window.PX_SAY = text => {
    const pet = document.querySelector('.px-pet');
    speak(pet, text);
    pet.classList.remove('jump'); void pet.offsetWidth; pet.classList.add('jump');
    clearTimeout(pet.jumpTimer);
    pet.jumpTimer = setTimeout(() => pet.classList.remove('jump'), 520);
    const rc = pet.getBoundingClientRect();
    let toast = document.querySelector('.px-toast');
    if (toast) toast.hidden = true;
    if (!rc.width || rc.top < 0 || rc.top > window.innerHeight) {
      if (!toast) { toast = mk('div', 'px-toast'); toast.setAttribute('role', 'status'); document.body.append(toast); }
      toast.textContent = text; toast.hidden = false;
      clearTimeout(toast.timer); toast.timer = setTimeout(() => { toast.hidden = true; }, 3500);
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
  function refreshQuests(d, id) {
    dash.draw('quests'); dash.draw('quest-count');
    const { st } = window.PX_QVIEW(d);
    const count = Q.filter(([id]) => st[id]).length;
    if (!st[id]) {
      const banner = document.querySelector('.px-capture');
      if (banner?.dataset.captured === id) banner.remove();
      document.querySelector('.px-fw')?.remove();
      if (id !== 'water') window.PX_SAY(`已撤回，${d === today() ? '今天' : d.slice(5).replace('-', '/')}完成了 ${count} 项。`);
      return;
    }
    captureFlag(id);
    if (count === Q.length) { fireworks(); window.PX_SAY('新的可能性已解锁！四个据点全拿下！'); }
    else window.PX_SAY('新的可能性已解锁！还剩 ' + (Q.length - count) + ' 项。');
  }
  dash.draw('quests', el => {
    el.replaceChildren();
    const d = selDate();
    const { st, from } = window.PX_QVIEW ? window.PX_QVIEW(d) : { st: qGet(d), from: {} };
    Q.forEach(([id, name, hint]) => {
      const b = mk('button', 'px-q'); b.type = 'button'; b.dataset.quest = id;
      b.setAttribute('aria-pressed', !!st[id]);
      b.disabled = d > today() || (isToday() && !!from[id]);
      const t = mk('span');
      const action = id === 'water' && !b.disabled ? (st.water ? '点一下撤回' : '点一下记满 8 杯') : hint;
      t.append(document.createTextNode(name), mk('small', null, from[id] ? '聊天已记录' : action));
      b.append(mk('span', 'bx', st[id] ? '✓' : ''), t);
      b.onclick = () => {
        if (d !== selDate() || d > today()) return rollover();
        if (from[id]) window.PX_API.undoCheckin(d, id, from[id]);
        else if (id === 'water') window.PX_API.toggleWater(d);
        else {
          const cur = qGet(d);
          cur[id] = !cur[id];
          qSet(d, cur);
          refreshQuests(d, id);
        }
        const q = el.querySelector(`[data-quest="${id}"]`);
        if (q.getAttribute('aria-pressed') === 'true') q.classList.add('checked');
        q.focus({ preventScroll: true });
      };
      el.append(b);
    });
  });
  dash.draw('quest-count', el => {
    const d = selDate(), st = window.PX_QVIEW ? window.PX_QVIEW(d).st : qGet(d);
    el.textContent = `${Q.filter(([id]) => st[id]).length} / ${Q.length} 完成`;
  });

  // ---------- game layer: day flags, level, achievements, review ----------
  // A day counts toward calorie/protein goals once it is "closed": it's in the past, or dinner has been logged.
  // Graded daily score (out of 100): each item loses points smoothly the further it is from target.
  // 热量 40 分：在上限内满分，超出按 exp(-(超出/250)²) 衰减（超 100 约 34 分，超 200 约 21 分，超 300 约 10 分）；
  //   低于区间下限按 exp(-(差值/500)²) 衰减，吃少的扣分比吃多的轻。
  // 蛋白质 20 分：吃满目标才满分，50% 以下 0 分，中间平滑过渡（90% 约 19 分，75% 约 10 分）。
  // 入睡 20 分：比理想入睡时间（或 PX_SLEEP_PLAN 里当晚的计划）每晚一点就少一点，晚 1 小时约 13 分，晚 2 小时约 3 分。
  // 睡眠时长 20 分：比目标少 1 小时约 13 分，少 2 小时约 3 分。
  const fade = (x, s) => Math.exp(-(x / s) * (x / s));
  const bedTarget = ds => { // a row's bedtime belongs to the night before its date
    const d = D(ds); d.setUTCDate(d.getUTCDate() - 1); const night = iso(d); let h = BEDH;
    (window.PX_SLEEP_PLAN || []).forEach(x => { if (night >= x[0]) h = toH(x[1], false); });
    return h;
  };
  const ptsK = k => k > T.kcalHi ? 40 * fade(k - T.kcalHi, 250) : k < T.kcalLo ? 40 * fade(T.kcalLo - k, 500) : 40;
  const ptsP = p => { const r = p / T.protein; if (r >= 1) return 20; if (r <= 0.5) return 0; const t = (r - 0.5) / 0.5; return 20 * t * t * (3 - 2 * t); };
  const ptsE = (b, ds) => 20 * fade(Math.max(0, b - bedTarget(ds)), 1.5);
  const ptsS = sh => 20 * fade(Math.max(0, T.sleep - sh), 1.5);
  const dayFlags = () => {
    const all = rows().slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const dinners = new Set(mealRows().filter(m => m.meal === 'dinner').map(m => m.date));
    const now = today();
    return all.map(r => {
      const ds = String(r.date), k = num(r.kcal), p = num(r.protein_g), sh = num(r.sleep_h), b = toH(r.bedtime, false);
      const closed = isFinite(k) && (ds < now || dinners.has(ds));
      return { date: ds, k, p, sh, logged: isFinite(k), hasBed: isFinite(b), closed,
        inK: closed && k <= T.kcalHi, pOK: closed && isFinite(p) && p >= proteinMin,
        early: isFinite(b) && b <= BEDH, slept7: isFinite(sh) && sh >= T.sleep,
        sk: closed ? ptsK(k) : NaN, sp: closed && isFinite(p) ? ptsP(p) : NaN,
        se: isFinite(b) ? ptsE(b, ds) : NaN, ss: isFinite(sh) ? ptsS(sh) : NaN };
    }).map(f => Object.assign(f, { perfect: f.sk === 40 && f.sp === 20 && f.se === 20 && f.ss === 20 })); // SSS：四项全满分
  };
  const streak = (fl, key) => { let best = 0, cur = 0, prev = null;
    fl.forEach(f => { if (f[key]) { const nx = prev ? (() => { const d = D(prev); d.setUTCDate(d.getUTCDate() + 1); return iso(d); })() : null; cur = (prev && nx === f.date) ? cur + 1 : 1; prev = f.date; best = Math.max(best, cur); } else { cur = 0; prev = null; } });
    return best; };
  const count = (fl, key) => fl.filter(f => f[key]).length;
  const xpOf = (fl) => fl.reduce((s, f) => s + (f.logged ? 10 : 5) + (f.inK ? 20 : 0) + (f.pOK ? 10 : 0) + (f.early ? 15 : 0) + (f.slept7 ? 10 : 0) + (f.perfect ? 10 : 0), 0);
  const LV = ['新手村村民', '见习冒险者', '自律剑士', '控卡骑士', '作息大师', '传说勇者'];

  dash.draw('level', (el) => {
    el.replaceChildren(); const fl = dayFlags(); if (!fl.length) return;
    const xp = xpOf(fl) + (window.PX_BONUS_XP ? window.PX_BONUS_XP() : 0), lv = Math.floor(xp / 100) + 1, inLv = xp % 100;
    el.append(mk('span', 'px-lvtag', 'Lv.' + lv));
    const bar = mk('span', 'px-xp'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `经验 ${inLv}/100`);
    for (let i = 0; i < 10; i++) { const c = mk('i'); if (i < Math.floor(inLv / 10)) c.className = 'on'; bar.append(c); }
    const name = mk('span', 'px-lvname');
    name.append(mk('span', null, LV[Math.min(lv - 1, LV.length - 1)] + ' · '), document.createTextNode(inLv + '/100 XP'));
    el.append(bar, name);
    el.title = `经验来源：记录一天 +10，热量达标 +20，蛋白质达到目标的 90% +10，${BED} 前睡 +15，睡够 ${T.sleep} 小时 +10，SSS 满分日再 +10，每日挑战 +15`;
  });

  const ACH = [
    ['✎', '#ffccaa', '初次存档', '记下第一天', fl => [count(fl, 'logged'), 1]],
    ['▲', '#ffa300', '三日连签', '连续 3 天记录饮食', fl => [streak(fl, 'logged'), 3]],
    ['★', '#ffec27', '七日连签', '连续 7 天记录饮食', fl => [streak(fl, 'logged'), 7]],
    ['☾', '#83769c', '满月勇者', '累计记录 30 天', fl => [count(fl, 'logged'), 30]],
    ['✓', '#00e436', '控卡成功', `一天热量不超 ${fmt(T.kcalHi)}`, fl => [count(fl, 'inK'), 1]],
    ['⚡', '#29adff', '控卡三连', '连续 3 天热量不超标', fl => [streak(fl, 'inK'), 3]],
    ['♥', '#ff77a8', '蛋白质战士', '一天蛋白质达目标的 90%', fl => [count(fl, 'pOK'), 1]],
    ['◆', '#ff004d', '补给大师', '累计 7 天达到蛋白质目标的 90%', fl => [count(fl, 'pOK'), 7]],
    ['☀', '#ffec27', '早睡鸟', `${BED} 前睡一次`, fl => [count(fl, 'early'), 1]],
    ['♪', '#00e436', '早睡一周', `连续 7 晚 ${BED} 前睡`, fl => [streak(fl, 'early'), 7]],
    ['+', '#29adff', '满血复活', `睡够 ${T.sleep} 小时`, fl => [count(fl, 'slept7'), 1]],
    ['♛', '#ffa300', '完美一天', '控卡、蛋白质、早睡同一天全达成', fl => [fl.filter(f => f.inK && f.pOK && f.early).length, 1]],
    ['✦', '#ff77a8', '满分一天', '拿到一次 SSS：热量、蛋白质、入睡、时长四项全满分', fl => [count(fl, 'perfect'), 1]]
  ];
  const earned = fl => ACH.filter(([, , , , score]) => {
    const [count, goal] = score(fl);
    return count >= goal;
  });
  dash.draw('achv-count', el => {
    el.textContent = `已解锁 ${earned(dayFlags()).length} / ${ACH.length}`;
  });
  let checkedBadges = false;
  dash.draw('unlocked', el => {
    if (checkedBadges || dash.data('daily').status !== 'ok' || dash.data('meals').status !== 'ok') return;
    checkedBadges = true;
    const names = earned(dayFlags()).map(a => a[2]);
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem('px-badges'));
      localStorage.setItem('px-badges', JSON.stringify(names));
    } catch { return; }
    if (!Array.isArray(saved)) return;
    const fresh = names.filter(name => !saved.includes(name));
    if (fresh.length) {
      el.hidden = false;
      el.textContent = '+' + fresh.length;
      el.setAttribute('aria-label', `新解锁 ${fresh.length} 个成就`);
      window.PX_SAY(`新成就「${fresh[0]}」！到战绩里看看吧。`);
      fireworks();
    }
  });
  dash.draw('achv', (el) => {
    el.replaceChildren(); const fl = dayFlags();
    ACH.forEach(([ic, col, name, desc, fn]) => {
      const [c, g] = fn(fl); const on = c >= g;
      const a = mk('button', 'px-a'); a.type = 'button'; a.dataset.on = on ? '1' : '0';
      const i = mk('span', 'ic', on ? ic : '?');
      i.style.background = col; a.append(i);
      const t = mk('div'); t.append(mk('b', null, name), mk('span', null, on ? desc + ' ✓' : desc + `（${Math.min(c, g)}/${g}）`));
      if (!on && g > 1) { const pg = mk('div', 'pg'); const f = mk('i'); f.style.width = Math.round(Math.min(c, g) / g * 100) + '%'; pg.append(f); t.append(pg); }
      a.append(t); a.setAttribute('aria-label', name + (on ? '，已解锁' : `，未解锁，进度 ${Math.min(c, g)}/${g}`));
      a.onclick = () => {
        const msg = on ? `「${name}」已解锁！${desc}。` : `「${name}」还差 ${g - Math.min(c, g)} 天。`;
        window.PX_SAY(msg);
        if (on) { a.classList.remove('checked'); void a.offsetWidth; a.classList.add('checked'); }
      };
      el.append(a);
    });
  });

  function dayReport(date, flag, add) {
    const row = selRow() || {};
    const { st, cups } = window.PX_QVIEW(date);
    const done = Q.filter(([id]) => st[id]).length;
    const meals = mealRows().filter(r => r.date === date);
    const minutes = Math.round(flag?.sh * 60), k = num(row.kcal), p = num(row.protein_g);
    add('日期', date.slice(5).replace('-', '/') + ' 周' + '日一二三四五六'[D(date).getUTCDay()]);
    add('餐食', meals.length ? meals.length + ' 餐' : '—');
    add('热量', Number.isFinite(k) ? fmt(k) + ' 千卡' : '—');
    add('蛋白质', Number.isFinite(p) ? `${fmt(p)} / ${T.protein} 克` : '—');
    add('入睡至起床', row.bedtime && row.wake ? row.bedtime + ' – ' + row.wake : '—');
    add('睡眠', Number.isFinite(minutes) ? `${Math.floor(minutes / 60)} 小时${minutes % 60 ? ' ' + minutes % 60 + ' 分' : ''}` : '—');
    add('喝水', cups + ' / 8 杯');
    add('任务', done + ' / ' + Q.length + ' 项');
    if (!flag?.logged) return Number.isFinite(k) ? '按已记录的餐食临时合计，待日汇总更新后结算。' : '还没有当天的饮食记录，暂不评分。';
    if (!flag.closed) return '已记录的餐食计入当天总量，晚餐记好后结算。';
    if (!flag.hasBed || !Number.isFinite(flag.sh) || !Number.isFinite(flag.p)) return '当天记录不完整，暂不评分。';
    const delta = Math.round(flag.k - T.kcalHi);
    const energy = delta > 0 ? `热量超过上限 ${fmt(delta)} 千卡` : flag.k < T.kcalLo ? '热量低于目标区间' : '热量在目标区间内';
    const diff = minutes - Math.round(T.sleep * 60);
    return energy + '，' + (diff < 0 ? `睡眠比目标少 ${-diff} 分钟。` : '睡眠时长达标。');
  }

  document.querySelectorAll('[data-rv]').forEach(b => b.addEventListener('click', () => {
    S.rv = b.dataset.rv; document.querySelectorAll('[data-rv]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); dash.draw('review');
  }));
  dash.draw('review', (el) => {
    el.replaceChildren(); const s = selDate(); if (!s) { el.append(mk('p', 'px-empty', '还没有记录。')); return; }
    const single = S.rv === 'day';
    let a, z, label;
    if (single) { a = z = s; }
    else if (S.rv === 'month') { a = s.slice(0, 7) + '-01'; const d = D(a); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); z = iso(d); label = (+s.slice(5, 7)) + ' 月'; }
    else { a = monday(s); const d = D(a); d.setUTCDate(d.getUTCDate() + 6); z = iso(d); label = a.slice(5).replace('-', '/') + ' - ' + z.slice(5).replace('-', '/'); }
    const allF = dayFlags(), fl = allF.filter(f => f.date >= a && f.date <= z);
    const first = allF[0]?.date, last = latest();
    if (!single && !fl.length) { el.append(mk('p', 'px-empty', '这段时间还没有记录。')); return; }
    const end = z < last ? z : last; const from = a > first ? a : first;
    const span = Math.max(1, Math.round((D(end) - D(from)) / 864e5) + 1);
    const closed = fl.filter(f => f.closed), logged = fl.filter(f => f.logged), slp = fl.filter(f => isFinite(f.sh)), bed = fl.filter(f => f.hasBed);
    const avg = (arr, k) => arr.length ? arr.reduce((t, f) => t + f[k], 0) / arr.length : NaN;
    // each item is averaged over the days that have it, so a week score is the mean of its daily scores
    const pts = (arr, k) => arr.length ? arr.reduce((t, f) => t + (isFinite(f[k]) ? f[k] : 0), 0) / arr.length : 0;
    const parts = [['热量', pts(closed, 'sk'), 40], ['蛋白', pts(closed, 'sp'), 20], ['入睡', pts(bed, 'se'), 20], ['时长', pts(slp, 'ss'), 20]];
    const pr = parts.map(x => Math.round(x[1])); // the total is the sum of the shown item scores, so they always add up
    const partLine = (i, j) => `${parts[i][0]} ${pr[i]}/${parts[i][2]}，${parts[j][0]} ${pr[j]}/${parts[j][2]}`;
    const addParts = (add, what) => { add('饮食' + what, partLine(0, 1)); add('睡眠' + what, partLine(2, 3)); };
    const box = mk('div', 'px-rev');
    let grade = '?', gcol = '#5f574f', score = NaN;
    if (closed.length && (!single || (bed.length && slp.length && isFinite(closed[0].p)))) {
      score = pr.reduce((t, x) => t + x, 0);
      // SSS only when every item is exactly full (for a week or month: every day); a total that merely rounds to 100 shows as 99
      if (score >= 100 && !parts.every(x => x[1] === x[2])) score = 99;
      [[100, 'SSS', '#ff77a8'], [95, 'SS', '#ffec27'], [90, 'S', '#ffa300'], [75, 'A', '#00e436'], [60, 'B', '#29adff'], [40, 'C', '#83769c'], [-1, 'D', '#ff004d']].some(([t, g, c]) => { if (score >= t) { grade = g; gcol = c; return true; } return false; });
    }
    const gd = mk('div', 'px-grade'); gd.style.background = gcol; gd.dataset.len = grade.length; gd.append(document.createTextNode(grade), mk('small', null, isFinite(score) ? Math.round(score) + ' 分' : '待结算'));
    gd.setAttribute('aria-label', isFinite(score) ? '评级 ' + grade : '待结算');
    const dl = mk('dl', 'px-rl');
    const add = (k, v) => dl.append(mk('dt', null, k), mk('dd', null, v));
    box.append(gd, dl); el.append(box);
    if (single) {
      const tip = dayReport(s, fl[0], add);
      if (isFinite(score)) addParts(add, '得分');
      dl.append(mk('div', 'px-rtip', tip));
      return;
    }
    add('范围', label);
    add('打卡', `${logged.length} / ${span} 天`);
    if (isFinite(score)) addParts(add, '均分');
    add('平均热量', closed.length ? fmt(Math.round(avg(closed, 'k'))) + ' 千卡' : '—');
    add('热量达标', closed.length ? `${closed.filter(f => f.inK).length} / ${closed.length} 天` : '—');
    const withProtein = closed.filter(f => isFinite(f.p));
    add('平均蛋白质', withProtein.length ? Math.round(avg(withProtein, 'p')) + ' 克' : '—');
    add('平均睡眠', slp.length ? d3.format('.1f')(avg(slp, 'sh')) + ' 小时' : '—');
    add(`${BED} 前睡`, bed.length ? `${bed.filter(f => f.early).length} / ${bed.length} 晚` : '—');
    if (closed.length >= 2) { const best = closed.slice().sort((p, q) => Math.abs(p.k - MID) - Math.abs(q.k - MID))[0]; add('最稳一天', `${+best.date.slice(5, 7)}/${+best.date.slice(8)}，${fmt(best.k)} 千卡`); }
    let tip = '这段时间还没有吃完一整天的记录，晚饭记上就会结算。';
    if (closed.length) {
      const ratio = i => parts[i][1] / parts[i][2];
      const w = [['inK', ratio(0), '热量是最大短板：主食减到一拳，油炸和含糖饮料先停。'], ['pOK', ratio(1), '蛋白质常常不够：每餐加一份蛋、奶、豆腐或瘦肉。'], ['early', bed.length ? ratio(2) : 1, `睡得太晚：先把入睡提前一点，手机 ${BED} 放远。`], ['slept7', slp.length ? ratio(3) : 1, `睡不够 ${T.sleep} 小时：晚睡就别早起太多，午间补 20 分钟。`]].sort((p, q) => p[1] - q[1])[0];
      tip = w[1] >= 0.8 ? '各项都不错，保持这个节奏就行。' : w[2];
    }
    dl.append(mk('div', 'px-rtip', tip));
  });

  // ---------- today's panels ----------
  window.PX_API = { T, fmt, mk, D, iso, toH, rows, mealRows, rowFor, proteinMin, proteinGap, latest, selDate, selRow, today, isToday, dayFlags, streak, pick, qGet, qSet, refreshQuests, rollover };

  dash.draw('tgt', (el) => { const v = T[el.dataset.k]; el.textContent = v == null ? '—' : fmt(v); });
  dash.draw('ideal', (el) => { el.textContent = `理想 ${BED}-${WAKE}`; });

  dash.draw('day-label', el => { el.textContent = isToday() ? '今日' : '当日'; });
  dash.draw('daychip', el => {
    const s = selDate(), d = D(s);
    el.textContent = d3.utcFormat('%m/%d')(d) + ' 周' + '日一二三四五六'[d.getUTCDay()];
    const back = document.querySelector('.px-return');
    back.textContent = isToday() ? '今天' : '回到今天';
    back.disabled = isToday();
  });
  dash.draw('meal-count', el => {
    el.replaceChildren();
    const n = mealRows().filter(r => r.date === selDate()).length;
    const last = !selRow() && !n ? latestRecord(today()) : null;
    if (last) {
      const b = mk('button', 'px-link', '最近存档 ' + last.slice(5).replace('-', '/') + ' ›');
      b.type = 'button'; b.onclick = () => pick(last); el.append(b);
    } else el.textContent = n ? '已记录 ' + n + ' 餐' : '暂无餐食';
  });
  dash.draw('week', el => {
    el.replaceChildren();
    const s = selDate(), start = monday(s), dates = savedDates();
    setArrow('.px-prev', dates.filter(d => d < start).reverse(), s);
    setArrow('.px-next', dates.filter(d => monday(d) > start), s);
    const closed = new Set(dayFlags().filter(f => f.closed).map(f => f.date));
    for (let i = 0; i < 7; i++) {
      const d = D(start); d.setUTCDate(d.getUTCDate() + i); const ds = iso(d); const r = rowFor(ds);
      const b = mk('button', 'px-day'); b.type = 'button';
      b.setAttribute('aria-pressed', ds === s ? 'true' : 'false');
      const k = r ? num(r.kcal) : NaN;
      const isOpen = !closed.has(ds) && k <= T.kcalHi;
      const st = mk('span', 'st');
      st.dataset.state = !isFinite(k) ? 'none' : k > T.kcalHi ? 'over' : isOpen ? 'pending' : 'ok';
      b.append(mk('span', 'w', '一二三四五六日'[i]), mk('span', 'n', d.getUTCDate()), st);
      b.setAttribute('aria-label', `${d.getUTCMonth() + 1}月${d.getUTCDate()}日` + (isFinite(k) ? `，${k} 千卡` + (k > T.kcalHi ? '，超标' : isOpen ? '，还没结算' : '，未超上限') : r ? '，只有睡眠记录' : '，没有饮食记录'));
      if (ds === today()) b.setAttribute('aria-current', 'date');
      b.disabled = ds > today() && !dates.includes(ds);
      b.onclick = () => {
        pick(ds);
        el.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      };
      el.append(b);
    }
  });

  dash.draw('summary', el => {
    const r = selRow() || {}, k = num(r.kcal), p = num(r.protein_g), sleep = num(r.sleep_h);
    const duration = Math.round(sleep * 60);
    el.replaceChildren();
    function stat(icon, label, amount, unit, value, target, detail, over) {
      const row = mk('div', 'px-stat ' + icon), pic = mk('i');
      if (window.PX_ICON) pic.innerHTML = window.PX_ICON(icon);
      const number = mk('span', 'px-amount'), valid = Number.isFinite(value);
      number.append(mk('b', null, valid ? amount : '—'), document.createTextNode(' ' + unit));
      const track = mk('div', 'px-track');
      const fill = mk('i');
      fill.style.width = (valid ? Math.min(100, Math.max(0, value / target * 100)) : 0) + '%';
      track.append(fill);
      const note = mk('span', over ? 'excess' : '', valid ? detail : '暂无记录');
      row.append(pic, mk('strong', null, label), number, note, track);
      el.append(row);
    }
    stat('flame', '能量', fmt(k), '千卡', k, T.kcalHi,
      (k > T.kcalHi ? '超上限 ' : '距上限 ') + fmt(Math.round(Math.abs(k - T.kcalHi))), k > T.kcalHi);
    stat('egg', '蛋白质', fmt(p), '克', p, T.protein,
      p < proteinMin ? `还差 ${proteinGap(p)} 克` : '✓ 达标');
    stat('moon', '睡眠', Math.floor(duration / 60), Number.isFinite(duration) ? '时 ' + duration % 60 + ' 分' : '小时', sleep, T.sleep,
      sleep < T.sleep ? `还差 ${Math.round((T.sleep - sleep) * 60)} 分` : `已满 ${T.sleep} 小时`);
  });

  dash.draw('mv', (el) => {
    const r = selRow(); const v = r ? num(r[el.dataset.f]) : NaN;
    el.textContent = isFinite(v) ? fmt(v) : '—';
  });

  dash.draw('chip', (el) => {
    const r = selRow(); const v = r ? num(r[el.dataset.f]) : NaN; const t = passMark(el.dataset.k); const u = el.dataset.u;
    const s = state(v, t, el.dataset.dir); el.dataset.s = s;
    if (el.dataset.f === 'kcal' && s === 'good' && v < T.kcalLo) {
      el.textContent = '未超上限';
      return;
    }
    el.textContent = s === 'none' ? '' : s === 'bad' ? '▲ 超出 ' + fmt(Math.round(v - t)) + ' ' + u : s === 'warn' ? '▼ 还差 ' + (el.dataset.k === 'protein' ? proteinGap(v) : fmt(Math.round(t - v))) + ' ' + u : '✓ 达标';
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
      .attr('aria-label', !isFinite(v) ? '还没有数据' : el.dataset.k === 'protein'
        ? `${fmt(v)} 克，目标 ${fmt(t)} 克，${fmt(proteinMin)} 克达标`
        : `${fmt(v)}，目标 ${fmt(t)}` + (v > t ? `，超出 ${fmt(Math.round(v - t))}` : ''));
    svg.append('rect').attr('x', 0).attr('y', 0).attr('width', W).attr('height', ch + 8).style('fill', '#000');
    const s = state(v, passMark(el.dataset.k), dir);
    const base = dir === 'min' && s !== 'good' ? '#ffcf55' : (el.dataset.c || '#479ddc');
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
    if (!r) { el.textContent = '这一天还没有热量记录。'; return; }
    if (!isFinite(k)) el.textContent = '这天还没有饮食记录。';
    else if (k > T.kcalHi) el.textContent = '红色格子代表超过上限的部分。';
    else if (k < T.kcalLo) el.textContent = `距上限还有 ${fmt(Math.round(T.kcalHi - k))} 千卡。`;
    else el.textContent = '在目标区间内。';
  });

  dash.draw('sleepchip', (el) => {
    const r = selRow(); const b = r ? toH(r.bedtime, false) : NaN;
    if (!isFinite(b)) { el.dataset.s = 'none'; el.textContent = ''; return; }
    const late = Math.round((b - BEDH) * 60);
    if (late > 0) { el.dataset.s = late > 60 ? 'bad' : 'warn'; el.textContent = '▲ 晚睡 ' + (late >= 60 ? Math.floor(late / 60) + ' 小时' + (late % 60 ? ' ' + late % 60 + ' 分' : '') : late + ' 分'); }
    else { el.dataset.s = 'good'; el.textContent = '✓ 准时入睡'; }
  });

  function sleepTimes(r) {
    const b = toH(r?.bedtime, false), w = toH(r?.wake, true);
    return { b, w, valid: Number.isFinite(b) && Number.isFinite(w) && w > b };
  }
  function sleepScale(nights, left, right) {
    const start = Math.floor(Math.min(21, BEDH, ...nights.map(r => r.b)));
    const end = Math.ceil(Math.max(36, WAKEH, ...nights.map(r => r.w)));
    return d3.scaleLinear([start, end], [left, right]);
  }

  dash.draw('sleep-tl', el => {
    if (!el.clientWidth) return;
    const r = selRow(), { b, w, valid } = sleepTimes(r);
    const W = el.clientWidth, H = W < 380 ? 90 : 106, y = H - 31;
    const x = sleepScale(valid ? [{ b, w }] : [], 14, W - 14);
    const [start, end] = x.domain();
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role','img')
      .attr('aria-label', valid ? `${r.bedtime} 入睡，${r.wake} 起床，理想 ${BED} 至 ${WAKE}` : '当天还没有完整的睡眠记录');
    const rect = (l, top, width, height, fill) => svg.append('rect').attr('x',l).attr('y',top)
      .attr('width',width).attr('height',height).attr('fill',fill);
    const label = (l, top, text, color, size, anchor='middle') => svg.append('text').attr('x',l)
      .attr('y',top).attr('fill',color).attr('font-size',size).attr('text-anchor',anchor).text(text);
    const sky = d3.scaleLinear([0,.28,.54,.77,1], ['#141730','#292d59','#5b5189','#e9897e','#ffd283']);
    for (let i=0;i<W;i+=3) {
      const t = Math.floor(32 * i / W) / 32;
      const h = y - 10 - Math.round((Math.sin(i/22) + Math.sin(i/11) + 2) * 3);
      rect(i,0,3,h,sky(t));
      rect(i,h,3,H-h,'#4f466e');
      const front = y - 6 - Math.round(4 * (1 + Math.cos(i/13)));
      rect(i,front,3,H-front,'#252843');
    }
    for (let i=0;i<30;i++) {
      const l = (i*47+5) % (W*.68), top = 4+(i*11)%38;
      if (top < 26 && (!valid || l < 108 || l > W-108)) continue;
      rect(l,top,i%6 ? 1 : 2,2,'#d5d5ff').attr('opacity',.8);
    }
    for (let i=0;i<7;i++) {
      const l = (i*.173+.025)%1 * W, k = i%3;
      for (let j=0;j<3;j++) rect(l-2-j*2,y-22-k*3+j*4,4+j*4,5,'#252843');
    }
    rect(0,y-5,W,H-y+5,'#252843');
    rect(13,9,12,12,'#ffebac'); rect(16,6,6,18,'#ffebac');
    rect(18,6,8,12,'#141730'); rect(21,18,5,2,'#141730');
    rect(W-26,12,14,10,'#fff3b8');rect(W-23,9,8,15,'#fff3b8');
    [[-3,0],[15,0],[6,-10],[6,8]].forEach(([u,v])=>rect(W-26+u,16+v,2,2,'#fff3b8'));
    if (valid) {
      label(33,21,'入睡 '+hm(b),'#fff6dc',13,'start');
      label(W-33,21,hm(w)+' 起床','#261c3c',13,'end')
        .attr('paint-order','stroke').attr('stroke','#ffbb95').attr('stroke-width',2.5);
    } else label(W/2,25,'还没有睡眠记录','#fff6dc',13);
    rect(x(start),y,W-28,7,'#595877');
    if (valid) {
      rect(x(b),y,x(w)-x(b),7,'#b19af5');
      rect(x(b),y,x(w)-x(b),2,'#ddd5ff');
      for (const hour of [b,w]) {
        rect(x(hour)-4,y-2,8,11,'#fff5da');
        rect(x(hour)-2,y+1,4,5,'#7260b0');
      }
    }
    rect(x(BEDH),y+10,Math.max(0,x(WAKEH)-x(BEDH)),2,'#ffd37e');
    const ticks = d3.range(Math.ceil(start/3)*3,end+1,3);
    ticks.forEach(hour => label(x(hour),H-5,hm(hour).slice(0,2), '#e8e6ff',11));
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
      if (r.meal === 'breakfast') tag.style.color = 'var(--ink)';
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

  function selectBar(group, r, text) {
    const on = r.date === selDate();
    const ds = r.date.slice(5).replace('-', '/');
    group.attr('role', 'button').attr('tabindex', 0).attr('data-date', r.date)
      .attr('aria-label', ds + '，' + text).attr('aria-pressed', on)
      .on('click', () => pick(r.date))
      .on('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        const chart = e.currentTarget.closest('.px-chart');
        pick(r.date);
        chart.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
    group.append('title').text(ds + ' · ' + text);
  }
  dash.draw('kcal-chart', (el) => {
    const d = dash.data('daily'); el.replaceChildren();
    if (d.status === 'error') { el.append(mk('p', 'px-empty', '这张图没加载出来。')); return; }
    if (d.status !== 'ok') return;
    const records = new Map(d.data.filter(r => isFinite(num(r.kcal))).map(r => [r.date, num(r.kcal)]));
    if (!records.size) { el.append(mk('p', 'px-empty', '还没有热量记录。')); return; }
    const last = D(d3.max(records.keys()));
    const data = d3.range(-13, 1).map(i => {
      const date = iso(d3.utcDay.offset(last, i));
      return { date, k:records.get(date) };
    });
    const W = el.clientWidth, H = W < 360 ? 172 : 198;
    const active = data.find(r => r.date === selDate() && r.k != null);
    const detail = mk('div', 'px-trend-head');
    detail.setAttribute('role','status');
    const value = mk('span');
    if (active) value.append(active.date.slice(5).replace('-', '/') + '　', mk('b', null, fmt(active.k)), ' 千卡');
    else value.append('点选日期查看热量');
    detail.append(value, mk('span', null, '日均 ' + fmt(Math.round(d3.mean(data, r => r.k)))));
    el.append(detail);
    const x = d3.scaleBand().domain(data.map(r => r.date)).range([40,W-1]);
    const [low, high] = d3.extent(data,r => r.k);
    const y = d3.scaleLinear().domain([Math.max(0,Math.min(low,T.kcalLo)-120), Math.max(high,T.kcalHi)+120])
      .nice(4).range([H-26,10]);
    const cx = r => x(r.date)+x.bandwidth()/2;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role','group').attr('aria-label','最近两周每日热量，单位千卡，点选查看记录');
    const grad = svg.append('defs').append('linearGradient').attr('id','kcal-shade').attr('x2','0%').attr('y2','100%');
    grad.append('stop').attr('stop-color','#65c6b4').attr('stop-opacity',.45);
    grad.append('stop').attr('offset','100%').attr('stop-color','#65c6b4').attr('stop-opacity',0);
    svg.append('rect').attr('x',40).attr('y',y(T.kcalHi)).attr('width',W-40)
      .attr('height',Math.max(0,y(T.kcalLo)-y(T.kcalHi))).attr('fill','#ffe6a2');
    y.ticks(4).forEach(t => {
      svg.append('line').attr('x1',40).attr('x2',W).attr('y1',y(t)).attr('y2',y(t)).attr('stroke','#d6c6b0').attr('stroke-dasharray','3 4');
      svg.append('text').attr('x',34).attr('y',y(t)+4).attr('text-anchor','end').text(fmt(t));
    });
    svg.append('line').attr('x1',40).attr('x2',W).attr('y1',y(T.kcalHi)).attr('y2',y(T.kcalHi)).attr('stroke','#cf8829').attr('stroke-dasharray','5 3');
    const defined = r => r.k != null;
    const line = d3.line().defined(defined).x(cx).y(r=>y(r.k));
    const area = d3.area().defined(defined).x(cx).y0(H-26).y1(r=>y(r.k));
    svg.append('path').attr('d',area(data)).attr('fill','url(#kcal-shade)');
    svg.append('path').attr('d',line(data)).attr('fill','none').attr('stroke','#207d79').attr('stroke-width',2.5).attr('stroke-linejoin','round');
    data.forEach((r,i) => {
      const X = cx(r);
      if (i === 0 || i === 13 || (i % (W<340 ? 4 : 3) === 0 && i<12)) {
        svg.append('text').attr('x',i===0?x(r.date):i===13?W:X).attr('y',H-5)
          .attr('text-anchor',i===0?'start':i===13?'end':'middle')
          .text(i===0||i===13 ? (+r.date.slice(5,7))+'/'+(+r.date.slice(8)) : +r.date.slice(8));
      }
      if (!defined(r)) return;
      const group = svg.append('g'), Y = y(r.k), selected = active === r;
      selectBar(group,r,fmt(r.k)+' 千卡');
      group.append('rect').attr('x',x(r.date)).attr('width',x.bandwidth()).attr('height',H).attr('fill','transparent');
      if (selected) {
        group.append('line').attr('x1',X).attr('x2',X).attr('y1',10).attr('y2',H-23).attr('stroke','#393652').attr('stroke-dasharray','3 3');
        group.append('rect').attr('x',X-7).attr('y',Y-7).attr('width',14).attr('height',14).attr('fill','#262442');
      }
      const size = selected ? 10 : 7;
      group.append('rect').attr('class','px-plot-dot').attr('x',X-size/2).attr('y',Y-size/2)
        .attr('width',size).attr('height',size).attr('stroke','#fff9e3').attr('stroke-width',1.5)
        .attr('fill',r.k>T.kcalHi?'#e05a43':'#197c78');
    });
  });

  dash.draw('sleep-chart', (el) => {
    const d = dash.data('daily'); el.replaceChildren();
    if (d.status === 'error') { el.append(mk('p', 'px-empty', '这张图没加载出来。')); return; }
    if (d.status !== 'ok') return;
    const data = d.data.map(r => ({ date: r.date, ...sleepTimes(r), h: num(r.sleep_h) }))
      .filter(r => r.valid).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
    if (!data.length) { el.append(mk('p', 'px-empty', '还没有睡眠记录。')); return; }
    const W = el.clientWidth, rowH = 31, H = rowH * data.length + 26;
    const x = sleepScale(data, 47, W-61);
    const [start,end] = x.domain();
    const active = data.find(r => r.date === selDate());
    const detail = mk('div', 'px-chart-detail');
    detail.setAttribute('role', 'status');
    detail.textContent = active ? `${active.date.slice(5).replace('-', '/')}　${hm(active.b)} 入睡 · ${hm(active.w)} 起床` : '点一行查看入睡和起床时间';
    el.append(detail);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'group')
      .attr('aria-label', '最近十四晚的睡眠时段和时长，点选查看记录');
    const label = (group, l, s, anchor='middle') => group.append('text').attr('x',l)
      .attr('y',14).attr('text-anchor',anchor).text(s);
    label(svg, 3, '日期', 'start');
    label(svg, W-4, '时长', 'end');
    for (const hour of d3.range(Math.ceil(start/3)*3,end+1,3)) {
      label(svg, x(hour), hm(hour).slice(0,2));
    }
    data.forEach((r, j) => {
      const row = svg.append('g').attr('transform', `translate(0,${26+j*rowH})`);
      const mins = Math.round(60*(Number.isFinite(r.h) ? r.h : r.w-r.b));
      const duration = `${Math.floor(mins/60)}时${String(mins%60).padStart(2,'0')}分`;
      selectBar(row, r, `${hm(r.b)} 入睡，${hm(r.w)} 起床，睡眠 ${duration}`);
      const bar = (l, y, w, h, color) => row.append('rect').attr('x',l).attr('y',y)
        .attr('width',w).attr('height',h).attr('fill',color);
      const on = r === active;
      bar(0,0,W,rowH,on ? '#e5ddfa' : 'transparent');
      label(row,3,r.date.slice(5).replace('-', '/'),'start').attr('y',20);
      label(row,W-4,duration,'end').attr('y',20);
      bar(x(start),9,x(end)-x(start),11,'#e4deea');
      bar(x(BEDH),21,x(WAKEH)-x(BEDH),3,'#e5a52d');
      bar(x(r.b),9,x(r.w)-x(r.b),11,on ? '#57449b' : '#8671be');
      bar(x(r.b),9,x(r.w)-x(r.b),3,on ? '#a995ed' : '#bda8ef');
      if (on) for (const hour of [r.b,r.w]) bar(x(hour)-2,7,4,15,'#312958');
    });
  });
})();
