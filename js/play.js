/*
 * play.js — six little interactions on top of the dashboard:
 *   喂螃蟹 (drag a meal onto the crab), 挖宝藏 + 收藏柜, 睡觉模式, 喝水打卡, 每日小挑战, 回看某一天.
 * Needs window.PX_API from app.js. Everything you tick or fill here is stored on this device only.
 */
(function () {
  const A = window.PX_API; if (!A) return;
  const T = A.T, fmt = A.fmt, mk = A.mk;
  const pad = (n) => String(n).padStart(2, '0');
  const today = A.today;
  const addDays = (s, n) => { const d = A.D(s); d.setUTCDate(d.getUTCDate() + n); return A.iso(d); };
  const md = (s) => (+s.slice(5, 7)) + '/' + (+s.slice(8));
  const num = (v) => (v == null || v === '') ? NaN : Number(v);
  const mem = window.PX_PMEM = window.PX_PMEM || {};
  const lsGet = (k, def) => { try { const v = localStorage.getItem(k); if (v != null) return JSON.parse(v); } catch (e) {} return k in mem ? mem[k] : def; };
  const lsSet = (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const say = (t) => window.PX_SAY && window.PX_SAY(t);
  const MEAL = window.PX_MEAL || {}, ORDER = window.PX_ORDER || [];
  const ready = () => dash.data('daily').status === 'ok' && dash.data('meals').status === 'ok';
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ----- check-ins reported in chat: dataset "checkins" (date,item,value,note), optional -----
  const ITEM_ALIAS = { protein: 'prot', '蛋白质': 'prot', '喝水': 'water', '走路': 'steps', '步数': 'steps', '放手机': 'phone', '挑战': 'challenge' };
  const ckRows = () => { const s = dash.data('checkins'); return s && s.status === 'ok' && Array.isArray(s.data) ? s.data : []; };
  const ckOf = (r) => { let it = String(r.item || '').trim().toLowerCase(); it = ITEM_ALIAS[it] || it; const v = num(r.value); return [String(r.date || '').trim(), it, isFinite(v) ? v : 1]; };
  // later rows win, so a correction is just a new row
  function checkins(d) {
    const values = {}, revision = {}, count = {};
    const ignored = A.qGet(d).ignored || {};
    for (const row of ckRows()) {
      const [date, id, value] = ckOf(row);
      if (date !== d || !id) continue;
      count[id] = (count[id] || 0) + 1;
      revision[id] = `${count[id]}:${value}`;
      values[id] = ignored[id] === revision[id] ? 0 : value;
    }
    return { values, revision };
  }
  window.PX_CHECK = d => checkins(d).values;
  // every date the chat log marks an item done
  const ckDates = (item) => { const out = new Set(); ckRows().forEach(r => { const [ds, it, v] = ckOf(r); if (it === item && ds) { if (v >= 1) out.add(ds); else out.delete(ds); } }); return [...out]; };
  // what the quest board shows: a tap on this device OR a check-in from chat
  window.PX_QVIEW = (d) => {
    const st = { ...A.qGet(d) }, { values, revision } = checkins(d), from = {};
    const chat = chatCups(d, values), cups = cupsOn(d, chat);
    st.water = cups >= CUPS;
    if (chat >= CUPS) from.water = revision.water;
    for (const id of ['steps', 'prot', 'phone']) {
      if (values[id] >= 1) { st[id] = true; from[id] = revision[id]; }
    }
    return { st, from, cups };
  };
  // draw a pixel picture from rows of letters; '.' is empty
  const sprite = (grid, pal, cell, extra) => {
    const w = grid[0].length * cell, h = grid.length * cell; let s = '';
    grid.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) s += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="${pal[ch]}"/>`; }));
    return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}${extra || ''}</svg>`;
  };
  const burst = (x, y, cols, o) => {
    if (reduced()) return; o = o || {};
    const box = mk('div', 'px-dust'); cols = cols || ['#ffec27', '#ffa300', '#fff1e8', '#ab5236'];
    const n = o.n || 12, r0 = o.r || 24;
    for (let i = 0; i < n; i++) {
      const p = mk('i', o.cls); const a = i / n * Math.PI * 2 + (o.cls ? Math.random() * .5 : 0), r = r0 + (i % 3) * 12;
      p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = cols[i % cols.length];
      // crumbs fall: bias the spread downward
      const dy = Math.sin(a) * r + (o.cls === 'crumb' ? 22 : 0);
      p.style.setProperty('--dx', Math.round(Math.cos(a) * r) + 'px'); p.style.setProperty('--dy', Math.round(dy) + 'px');
      box.append(p);
    }
    document.body.append(box); setTimeout(() => box.remove(), 1100);
  };
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  const loam = ['221323112213','113221022112','201113212331','121220112211',
    '312211233102','221322212112','102231112230','312112012212',
    '221202312123','113321223211','120212112310','232113221122'];
  const rock = ['222103332220','110021112211','003222201100','231112003322',
    '211100221112','100332211100','032211100221','222110032211',
    '110003222100','003221110032','321111003222','211000222111'];
  const ore = ['222103332220','115521112211','054422201150','234112003544',
    '211100221142','100332511100','032215540221','222114403211',
    '110003222150','005521110544','324411003242','211000222111'];
  const flow = ['002211122100','012331012211','221210002322','311200112213',
    '221111232112','013223221000','012113211110','112100002321',
    '232210112131','112311232112','001222111122','011210100132'];
  const turf = ['455554454555','444545444454','144424144114','214210124211', ...loam.slice(4)];
  const blocks = {
    grass: [turf, '#583c30 #805134 #a76642 #d49154 #528833 #92cb48', '#4c802b #67a738 #83ba43 #b3d94f'],
    snow: [turf, '#584238 #896356 #ab7350 #c09074 #93c8e9 #f5ffff', '#b0d5f2 #caebff #e8f7ff #ffffff'],
    sand: [loam, '#aa7147 #d89b53 #f6c976 #ffe6a2'],
    dirt: [loam, '#562d25 #8e442b #b96338 #e29254'],
    clay: [loam, '#44212a #713534 #955044 #be6e56'],
    stone: [rock, '#434451 #676475 #9896a1 #c7c5c8'],
    slate: [rock, '#272135 #443d52 #605a75 #938aab'],
    basalt: [rock, '#16142a #2c223c #47344e #604159'],
    gold: [ore, '#343042 #645665 #92807b #baac8d #ffb320 #fff091'],
    iron: [ore, '#363344 #5c5360 #81747c #ae9095 #cbc3be #ffecd6'],
    blue: [ore, '#152141 #30345e #47538e #6675ab #26cafa #bcfffe'],
    rose: [ore, '#331e4a #533253 #824d79 #a96592 #ff6fa9 #ffe1ed'],
    purple: [ore, '#23154a #422868 #725197 #9774ba #bf8bff #f7e6ff'],
    water: [flow, '#1d518d #287dc3 #4cb8ed #b1f4ff'],
    lava: [flow, '#5d1625 #df2230 #ff6b12 #ffef55']
  };
  const layers = {
    u1:'dirt', u2:'clay', peb:'stone', u3:'stone', u4:'slate', u5:'basalt',
    pool:'water', sea:'water', path:'sand', oreg:'gold', gold:'gold', orei:'iron',
    oreb:'blue', cr1:'blue', cr2:'rose', cr3:'purple', vein:'lava', lava:'lava', lava2:'lava'
  };

  function materialAt(x, y) {
    const svg = document.querySelector('.px-sky > svg');
    if (!svg) return;
    svg.style.pointerEvents = 'visiblePainted';
    const stack = document.elementsFromPoint(x, y);
    svg.style.removeProperty('pointer-events');
    for (const el of stack) {
      if (el.ownerSVGElement !== svg) continue;
      const key = el.classList[0] || el.parentElement.classList[0];
      if (key === 'g1' || key === 'g2') {
        const map = svg.parentElement.dataset.map;
        if (map === 'island' && key === 'g1') return 'sand';
        return map === 'snow' ? 'snow' : 'grass';
      }
      if (layers[key]) return layers[key];
    }
  }

  function texture(pattern, palette) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = pattern.length;
    const ctx = canvas.getContext('2d');
    pattern.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        ctx.fillStyle = palette[line[x]];
        ctx.fillRect(x, y, 1, 1);
      }
    });
    return `url(${canvas.toDataURL()})`;
  }

  const faces = new Map();
  document.addEventListener('click', event => {
    if (!event.target.matches('html, body, .px, #top, main, .px-page, .px-stack, .px-tour')) return;
    const { clientX: x, clientY: y } = event;
    const material = materialAt(x, y);
    if (!material) {
      if (y < document.querySelector('#top').getBoundingClientRect().bottom) document.querySelector('.px-cloud').click();
      return;
    }
    const [pattern, colors, cap] = blocks[material], palette = colors.split(' ');
    if (!faces.has(material)) {
      const side = texture(pattern, palette);
      faces.set(material, [side, cap ? texture(loam, cap.split(' ')) : side]);
    }
    const [side, top] = faces.get(material);
    burst(x, y, palette, { n: 14, r: 19 });
    const tile = mk('div', 'px-soil px-secret');
    tile.dataset.material = material;
    tile.setAttribute('aria-hidden', 'true');
    tile.style.left = Math.max(22, Math.min(innerWidth-22, x)) + 'px';
    tile.style.top = Math.max(22, y) + 'px';
    tile.style.setProperty('--lift', Math.min(56, Math.max(0, y-25)) + 'px');
    tile.style.setProperty('--side', side);
    tile.style.setProperty('--cap', top);
    tile.style.setProperty('--glow', palette.at(-1));
    const cube = mk('div');
    for (let i = 0; i < 5; i++) cube.append(mk('i'));
    tile.append(cube); document.body.append(tile);
    setTimeout(() => tile.remove(), 1400);
  });

  // ================= 1. 喂螃蟹 =================
  const CRAB = {
    idle: ['................', '................', '................', '...BBBBBBBBBB...', '...BBBBBBBBBB...', '...BBEBBBBEBB...', '...BBEBBBBEBB...', '.BBBBBBBBBBBBBB.', '.BBBPBBBBBBPBBB.', '...BBBBBBBBBB...', '...SSSSSSSSSS...', '....L.L..L.L....', '....L.L..L.L....'],
    yum: ['................', '................', '................', '...BBBBBBBBBB...', '...BBBBBBBBBB...', '...BBEBBBBEBB...', '...BBEBBBBEBB...', '.BBBBBBBBBBBBBB.', '.BBBPBBMMBBPBBB.', '...BBBBMMBBBB...', '...SSSSSSSSSS...', '....L.L..L.L....', '....L.L..L.L....'],
    open: ['................', '................', '................', '...BBBBBBBBBB...', '...BBBBBBBBBB...', '...BBEBBBBEBB...', '...BBEBBBBEBB...', '.BBBBBBBBBBBBBB.', '.BBBPBMMMMBPBBB.', '...BBBMRRMBBB...', '...SSSMMMMSSS...', '....L.L..L.L....', '....L.L..L.L....'],
    chew: ['................', '................', '................', '...BBBBBBBBBB...', '...BBBBBBBBBB...', '...BBBBBBBBBB...', '...BBEEBBEEBB...', '.BBBBBBBBBBBBBB.', '.BBPPBBBBBBPPBB.', '...BBBMMMMBBB...', '...SSSSSSSSSS...', '....L.L..L.L....', '....L.L..L.L....'],
    over: ['.............W..', '............WW..', '..............W.', '...BBBBBBBBBB.W.', '..BBBBBBBBBBBB..', '..BBEEBBBBEEBB..', '..BBBBBBBBBBBB..', 'BBBBBBBBBBBBBBBB', 'BBBRBBBMMBBBRBBB', '.BBBBBBBBBBBBBB.', '..SSSSSSSSSSSS..', '....L.L..L.L....', '....L.L..L.L....'],
    flex: ['.CC..........CC.', 'CCC....YY...CCC.', '.CC..........CC.', '..CBBBBBBBBBBC..', '...BBBBBBBBBB...', '...BBEBBBBEBB...', '...BBEBBBBEBB...', '...BBBBBBBBBB...', '...BPBBMMBBPB...', '...BBBBBBBBBB...', '...SSSSSSSSSS...', '....L.L..L.L....', '....L.L..L.L....'],
    full: ['..Y..........Y..', '.YYY........YYY.', '..Y..........Y..', '...BBBBBBBBBB...', '...BBBBBBBBBB...', '...BEBEBBEBEB...', '...BBBBBBBBBB...', '.BBBBBBBBBBBBBB.', '.BBBPBBBBBBPBBB.', '...BBBMMMMBBB...', '...SSSSSSSSSS...', '....L.L..L.L....', '....L.L..L.L....']
  };
  const CPAL = { B: '#d97757', S: '#a8502f', L: '#a8502f', E: '#000', P: '#ff77a8', R: '#ff004d', M: '#7e2553', W: '#29adff', C: '#a8502f', Y: '#ffec27' };
  const FOOD = {
    breakfast: [['..WWWW..', '.WWWWWW.', 'WWWOOWWW', 'WWOOOOWW', 'WWOOOOWW', 'WWWOOWWW', '.WWWWWW.', '..WWWW..'], { W: '#fff1e8', O: '#ffa300' }, ['#ffa300', '#fff1e8', '#ffec27']],
    lunch: [['..WWWW..', '.WWWWWW.', 'WWWWWWWW', 'KKKKKKKK', '.KRRRRK.', '.KRWRRK.', '..KRRK..', '..KKKK..'], { W: '#fff1e8', K: '#000', R: '#ff004d' }, ['#fff1e8', '#00e436', '#ab5236']],
    dinner: [['........', '..KKK..K', '.KBBBKKB', 'KWBBBBBK', 'KBBBBBBK', '.KBBBKKB', '..KKK..K', '........'], { K: '#000', B: '#29adff', W: '#fff' }, ['#29adff', '#fff1e8', '#c2c3c7']],
    snack: [['....g...', '...gN...', '.KKRRKK.', 'KRRWRRRK', 'KRWRRRRK', 'KRRRRRRK', '.KRRRRK.', '..KKKK..'], { K: '#000', R: '#ff004d', W: '#fff', g: '#00e436', N: '#ab5236' }, ['#ff004d', '#fff1e8', '#00e436']]
  };
  const foodOf = (meal) => FOOD[meal] || FOOD.lunch;
  const fedKey = (d) => 'px-fed-' + d;
  const mealsOf = (d) => A.mealRows().filter(r => String(r.date) === d).sort((a, b) => ORDER.indexOf(a.meal) - ORDER.indexOf(b.meal));
  const feedSums = (d) => {
    const fed = lsGet(fedKey(d), []); let k = 0, p = 0;
    mealsOf(d).forEach(r => { if (fed.includes(r.meal)) { k += num(r.kcal) || 0; p += num(r.protein_g) || 0; } });
    return { fed, k, p };
  };
  const moodOf = (s, all) => !s.fed.length ? 'idle' : s.k > T.kcalHi ? 'over' : s.p >= A.proteinMin ? 'flex' : (all && s.k >= T.kcalLo) ? 'full' : 'yum';
  // the crab's tummy grows a little with every meal
  const bellyOf = (k) => (1 + 0.16 * Math.min(1.3, Math.max(0, k) / T.kcalHi)).toFixed(3);
  const crabSvg = (f) => sprite(CRAB[f] || CRAB.idle, CPAL, 8);
  const setFace = (box, f) => { const b = box && box.querySelector('.px-fbody'); if (b) b.innerHTML = crabSvg(f); };
  let feedFx = null, feeding = false;
  const flyFood = (meal, from, to, done) => {
    if (reduced() || !from || !to || !document.body.animate) { done(); return; }
    const f = mk('div', 'px-fly'); f.innerHTML = sprite(foodOf(meal)[0], foodOf(meal)[1], 4); document.body.append(f);
    const [x0, y0] = from, [x1, y1] = to, h = Math.max(70, Math.abs(x1 - x0) * 0.3 + 50), kf = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - h * 4 * t * (1 - t);
      kf.push({ transform: `translate(${Math.round(x / 4) * 4 - 16}px,${Math.round(y / 4) * 4 - 16}px) rotate(${Math.round(t * 4) * 90}deg) scale(${(1 - t * 0.4).toFixed(2)})` });
    }
    let ended = false; const fin = () => { if (ended) return; ended = true; f.remove(); done(); };
    const a = f.animate(kf, { duration: 600, easing: 'linear', fill: 'forwards' }); a.onfinish = fin; a.oncancel = fin; setTimeout(fin, 1200);
  };
  const floatText = (x, y, lines) => {
    if (reduced()) return;
    const t = mk('div', 'px-ftxt'); lines.filter(Boolean).forEach((s, i) => t.append(mk(i ? 'small' : 'b', null, s)));
    t.style.left = x + 'px'; t.style.top = y + 'px'; document.body.append(t); setTimeout(() => t.remove(), 1500);
  };
  const moodFx = (box, mood) => {
    if (reduced() || !box.isConnected) return;
    const fx = { over: ['px-sweat', 3, ''], flex: ['px-spark', 4, '★'], full: ['px-heart', 3, '♥'], yum: ['px-note', 2, '♪'] }[mood]; if (!fx) return;
    box.classList.add('fx-' + mood);
    for (let i = 0; i < fx[1]; i++) { const s = mk('span', fx[0], fx[2]); s.style.left = (18 + i * (64 / fx[1]) + (i % 2) * 6) + '%'; s.style.animationDelay = (i * 0.15) + 's'; box.append(s); }
    setTimeout(() => { if (!box.isConnected) return; box.classList.remove('fx-' + mood); box.querySelectorAll('.px-sweat,.px-spark,.px-heart,.px-note').forEach(n => n.remove()); }, 1800);
  };
  const playFeed = (box, body, fx, mood, belly) => {
    if (reduced()) { body.innerHTML = crabSvg(mood); body.style.setProperty('--belly', belly); return; }
    const r = body.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height * 0.7;
    burst(mx, my, foodOf(fx.meal)[2], { n: 14, r: 18, cls: 'crumb' });
    floatText(mx, r.top, [MEAL[fx.meal] || '餐食', fmt(fx.k) + ' 千卡']);
    box.classList.add('gulp');
    const frames = ['chew', 'open', 'chew', 'open', 'chew', 'yum']; let i = 0;
    const tick = () => {
      if (!body.isConnected) return;
      if (i < frames.length) { body.innerHTML = crabSvg(frames[i++]); if (i === 3) body.style.setProperty('--belly', belly); setTimeout(tick, 130); return; }
      body.innerHTML = crabSvg(mood); box.classList.remove('gulp'); moodFx(box, mood);
    };
    tick();
  };
  const feedOne = (d, meal, from, zone) => {
    const before = feedSums(d); if (before.fed.includes(meal) || feeding) return;
    feeding = true;
    const box = document.querySelector('.px-fcrab'), tgt = zone && !zone.classList.contains('px-fcrab') ? zone : box;
    let to = null;
    if (tgt) { const b = tgt.querySelector('.px-fbody') || tgt, r = b.getBoundingClientRect(); if (r.width) to = [r.left + r.width / 2, r.top + r.height * (tgt === box ? 0.68 : 0.5)]; }
    const usingKeys = document.activeElement?.matches('.px-fchip:focus-visible');
    if (box) setFace(box, 'open');
    flyFood(meal, from, to, () => {
      feeding = false;
      if (A.selDate() !== d || window.PX_STATE.page !== 'food' || !box?.isConnected) return;
      lsSet(fedKey(d), before.fed.concat([meal]));
      const s = feedSums(d), list = mealsOf(d);
      const count = list.filter(r => s.fed.includes(r.meal)).length, all = count === list.length;
      const r = list.find(x => x.meal === meal);
      feedFx = { meal, mood: moodOf(s, all), k: num(r.kcal) || 0, prev: bellyOf(before.k) };
      dash.draw('feed');
      say(all ? '这天的餐食都尝过啦！' : `${MEAL[meal] || '这一餐'}真香！已尝过 ${count} 餐。`);
      if (usingKeys) document.querySelector('.px-fchip:enabled, .px-frow button')?.focus({preventScroll:true});
    });
  };
  dash.draw('feed', (el) => {
    el.replaceChildren(); if (!ready()) return;
    const d = A.selDate(); if (!d) { el.append(mk('p', 'px-empty', '还没有记录。')); return; }
    const list = mealsOf(d), s = feedSums(d), all = list.length && list.every(r => s.fed.includes(r.meal));
    const fx = feedFx; feedFx = null;
    const mood = fx ? fx.mood : moodOf(s, all), belly = bellyOf(s.k);
    const wrap = mk('div', 'px-feed');
    const crab = mk('div', 'px-fcrab'); crab.dataset.r = mood; crab.dataset.drop = '1';
    const body = mk('div', 'px-fbody'); body.innerHTML = crabSvg(fx ? 'open' : mood); body.style.setProperty('--belly', fx ? fx.prev : belly);
    crab.append(body, mk('small', null, list.length ? (all ? '全部尝过啦！' : '把饭菜拖给我') : '等你记下三餐'));
    const chips = mk('div', 'px-fchips');
    if (!list.length) chips.append(mk('p', 'px-empty', '这一天没有餐食记录。'));
    list.forEach(r => {
      const b = mk('button', 'px-fchip'); b.type = 'button';
      const eaten = s.fed.includes(r.meal); b.dataset.eaten = eaten ? '1' : '0';
      const ic = mk('i'); ic.innerHTML = sprite(foodOf(r.meal)[0], foodOf(r.meal)[1], 2);
      b.append(ic, document.createTextNode(MEAL[r.meal] || String(r.meal)), mk('small', null, (isFinite(num(r.kcal)) ? fmt(num(r.kcal)) : '?') + ' 千卡'));
      b.setAttribute('aria-label', (eaten ? '已喂：' : '喂螃蟹吃') + (MEAL[r.meal] || r.meal));
      if (eaten) b.disabled = true; else dragFeed(b, (pt, zone) => feedOne(d, r.meal, pt, zone));
      chips.append(b);
    });
    wrap.append(crab, chips);
    el.append(wrap);
    if (list.length) {
      const sum = mk('div', 'px-fsum');
      sum.setAttribute('role', 'status');
      const count = list.filter(r => s.fed.includes(r.meal)).length;
      const row = mk('div', 'px-frow'), rb = mk('button', 'px-link', '重新喂食');
      const meals = mk('div', 'px-fbar meals');
      for (let i = 0; i < list.length; i++) meals.append(mk('i', i < count ? 'on' : ''));
      row.append(mk('b', null, `已喂 ${count} / ${list.length} 餐`), meals);
      const kcal = num(A.selRow()?.kcal);
      if (Number.isFinite(kcal)) row.append(mk('span', null, `已记 ${fmt(kcal)} 千卡`));
      rb.type = 'button'; rb.disabled = !count || feeding;
      rb.onclick = () => {
        if (feeding) return;
        lsSet(fedKey(d), []); dash.draw('feed'); say('再来一遍，哪餐先上？');
        el.querySelector('.px-fchip')?.focus({ preventScroll: true });
      };
      row.append(rb);
      sum.append(row);
      function meter(icon, label, value, target, unit) {
        const line = mk('div', 'px-fmeter ' + icon);
        const pic = mk('i'), amount = mk('span'), bar = mk('div', 'px-fbar');
        pic.innerHTML = window.PX_ICON(icon);
        amount.append(mk('b', null, fmt(+value.toFixed(2))), ` / ${fmt(target)} ${unit}`);
        const energy = icon === 'flame', goal = energy ? 16 : 20;
        const fill = Math.round(value / target * goal);
        for (let i = 0; i < 20; i++) {
          const cell = mk('i', i < fill ? 'on' : '');
          if (energy && i >= goal && value > target && i < Math.max(fill, goal + 1)) cell.className = 'over';
          if (fx && i === Math.min(fill, 20) - 1 && !reduced()) cell.classList.add('new');
          bar.append(cell);
        }
        line.append(pic, mk('strong', null, label), amount, bar);
        sum.append(line);
      }
      meter('flame', '已喂热量', s.k, T.kcalHi, '千卡');
      meter('egg', '蛋白质', s.p, T.protein, '克');
      el.append(sum);
    }
    if (fx) playFeed(crab, body, fx, mood, belly);
  });
  // drag a chip onto the feeding crab (or the crab at the top); a plain tap feeds too
  function dragFeed(chip, onFeed) {
    let st = null, ghost = null, skipClick = false, hotZone = null;
    const zones = () => [...document.querySelectorAll('[data-drop="1"], .px-pet')];
    const over = (x, y) => zones().find(z => { const r = z.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
    const hot = (z) => {
      if (z === hotZone) return; hotZone = z;
      document.querySelectorAll('[data-drop="1"]').forEach(n => { n.classList.toggle('hot', n === z); setFace(n, n === z ? 'open' : n.dataset.r); });
    };
    chip.addEventListener('pointerdown', (e) => { if (e.button) return; st = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { chip.setPointerCapture(e.pointerId); } catch (_) {} });
    chip.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      if (!ghost && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 6) { ghost = chip.cloneNode(true); ghost.classList.add('px-fghost'); document.body.append(ghost); }
      if (ghost) { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; hot(over(e.clientX, e.clientY) || null); }
    });
    const end = (e, cancel) => {
      if (!st) return; const g = ghost; st = null; ghost = null;
      if (!g) return; g.remove(); const z = !cancel && over(e.clientX, e.clientY); hotZone = undefined; hot(null); skipClick = true; setTimeout(() => { skipClick = false; }, 0);
      if (z) onFeed([e.clientX, e.clientY], z); else say('拖到螃蟹身上它才吃得到哦');
    };
    chip.addEventListener('pointerup', (e) => end(e, false));
    chip.addEventListener('pointercancel', (e) => end(e, true));
    chip.addEventListener('click', () => { if (!skipClick) onFeed(center(chip), null); });
  }

  // ================= 2. 挖宝藏 + 收藏柜 =================
  const SH = {
    coin: ['..XXXX..', '.XYYYYX.', 'XYYXXYYX', 'XYXYYXYX', 'XYXYYXYX', 'XYYXXYYX', '.XYYYYX.', '..XXXX..'],
    pot: ['..XXXX..', '...YY...', '..XYYX..', '.XYYYYX.', 'XYYZZYYX', 'XYYYYYYX', '.XYYYYX.', '..XXXX..'],
    fish: ['........', 'Y.....Y.', 'YY.Y.YYY', 'YYYYYYXY', 'YY.Y.YYY', 'Y.....Y.', '........', '........'],
    shell: ['..YYYY..', '.YXXXXY.', 'YX.YY.XY', 'YXY..YXY', 'YXY.XYXY', 'YX.YY.XY', '.YXXXXY.', '..YYYY..'],
    bug: ['...YY...', '..YXXY..', '.YXYYXY.', 'YYXYYXYY', '.YXYYXY.', 'YYXYYXYY', '.YXYYXY.', '..Y..Y..'],
    drop: ['...Y....', '..YYY...', '.YYXYY..', '.YXZXY..', 'YYXXXYY.', 'YYYXYYY.', '.YYYYY..', '..YYY...'],
    rock: ['........', '..XXXX..', '.XYZYYX.', 'XYYYYZYX', 'XYZYYYYX', 'XYYYZYYX', '.XXXXXX.', '........'],
    nug: ['........', '...ZY...', '..YYYY..', '.YZYYYY.', 'YYYYXYYY', 'YYXYYYYX', '.YYYYYX.', '..XXXX..'],
    tooth: ['.YYYYY..', 'YZYYYYY.', 'YYYYYYY.', '.YYYYY..', '.YYYYY..', '..YYYY..', '..YYY...', '...Y....'],
    gem: ['........', '.XXXXXX.', 'XZYYYYYX', 'XYYYYYYX', '.XYYYYX.', '..XYYX..', '...XX...', '........'],
    crys: ['...Z....', '..ZY..Z.', '..YY.ZY.', 'Z.YY.YY.', 'ZYYYXYY.', 'YYXYYYYY', 'XXXXXXXX', '........'],
    mush: ['..YYYY..', '.YZYYZY.', 'YYYYYYYY', 'YZYYYYZY', '...XX...', '...XX...', '..XXXX..', '........'],
    met: ['Z.......', '.Z......', '..Z.YY..', '...YXYY.', '..YYYYXY', '..YXYYYY', '...YYXY.', '....YY..'],
    dia: ['........', '.XYYYYX.', 'XYZYYYYX', 'YYYYYYYY', '.YYYYYY.', '..YYYY..', '...YY...', '........']
  };
  const ITEMS = [
    ['古铜钱', 'coin', '#ab5236', '#ffa300', '#ffec27', '表土', '不知道谁掉的，至少一百年了'],
    ['小陶罐', 'pot', '#7e2553', '#e0b088', '#ab5236', '表土', '里面装着一粒很老的种子'],
    ['鱼骨化石', 'fish', '#5f574f', '#fff1e8', '#c2c3c7', '黏土', '这里以前是一片海'],
    ['菊石', 'shell', '#ab5236', '#ffccaa', '#fff1e8', '黏土', '一圈一圈，像你一天天坚持'],
    ['三叶虫', 'bug', '#5f574f', '#c2c3c7', '#fff1e8', '黏土', '活了三亿年的老前辈'],
    ['琥珀', 'drop', '#ab5236', '#ffa300', '#ffec27', '黏土', '里面封着一只小飞虫'],
    ['铁矿石', 'rock', '#1d2b53', '#c2c3c7', '#fff1e8', '岩石', '沉甸甸的，补铁（不能吃）'],
    ['金块', 'nug', '#ab5236', '#ffec27', '#fff1e8', '岩石', '闪闪发光，跟你今天一样'],
    ['恐龙牙', 'tooth', '#5f574f', '#fff1e8', '#ffccaa', '岩石', '它也爱吃肉，蛋白质大户'],
    ['翡翠', 'gem', '#065f3a', '#00e436', '#c7f0ff', '岩石', '绿油油的，像一盘青菜'],
    ['蓝宝石', 'gem', '#1d2b53', '#29adff', '#c7f0ff', '晶洞', '在晶洞里发着蓝光'],
    ['紫水晶', 'crys', '#26356a', '#b69cff', '#fff1e8', '晶洞', '据说放床头睡得更香'],
    ['粉晶', 'crys', '#7e2553', '#ff77a8', '#fff1e8', '晶洞', '粉粉的，心情会变好'],
    ['发光蘑菇', 'mush', '#5f574f', '#00e4b0', '#fff1e8', '晶洞', '只能看，不能吃'],
    ['红宝石', 'gem', '#7e2553', '#ff004d', '#ffccaa', '熔岩', '靠近熔岩才有，烫手'],
    ['黑曜石', 'rock', '#000', '#3b3540', '#83769c', '熔岩', '火山凝成的玻璃'],
    ['陨石', 'met', '#3b3540', '#5f574f', '#ffa300', '熔岩', '从天上掉下来，一路挖到这'],
    ['钻石', 'dia', '#29adff', '#c7f0ff', '#fff1e8', '熔岩', '最深处的宝贝，坚持的奖励']
  ];
  const itemSvg = (it) => sprite(SH[it[1]], { X: it[2], Y: it[3], Z: it[4] }, 4);
  // treasure threshold: PX_T.dig if set, otherwise 100 kcal above kcalHi (a little looser than 控卡成功)
  const DIG = () => (Number.isFinite(T.dig) ? T.dig : T.kcalHi + 100);
  const digOK = (f) => !!f.closed && isFinite(f.k) && f.k <= DIG();
  const digStats = () => { const fl = A.dayFlags(); const earned = fl.filter(digOK).length; const dug = Math.min(lsGet('px-dug', 0) || 0, earned); return { earned, dug, left: earned - dug, fl }; };
  const CHEST = sprite(['.KKKKKKKK.', 'KOOOOOOOOK', 'KONNNNNNOK', 'KKKKYYKKKK', 'KNNNYYNNNK', 'KNNNNNNNNK', 'KOOOOOOOOK', 'KKKKKKKKKK'], { K: '#000', O: '#ffa300', N: '#ab5236', Y: '#ffec27' }, 3);
  const ICONS = {
    book: ['..KKKKKKKKK.', '.KBBBBBBBAK.', '.KVWWWWWBVK.', '.KVWWWWWBVK.', '.KVBBBBBBVK.', '.KVBYYYBBVK.', '.KVBBBBBBVK.', '.KVBBBBBBVK.', '.KKKKKKKKKK.', '.KWWWWWWWMK.', '..KKKKRRKKK.', '......RR....'],
    rice: ['....KKKK....','...KWWWWK...','..KWWWWWWK..','..KWWWWWWK..','.KWWWWWWWWK.','.KWWWWWWWCK.','KWWWWWWWWWCK','KWWWKKKKWWCK','KWWWKTTKWWCK','KCCCKTTKCCCK','.KKKKKKKKKK.'],
    star: ['.....KK.....','....KYYK....','....KYYK....','KKKKYWWYKKKK','KYYYYYYYYYYK','.KYYYYYYYYK.','..KYYYYYYK..','..KYYYYYYK..','.KYYYKKYYYK.','.KYKK..KKYK.','.KK......KK.'],
    pin: ['...KKKKKK...','..KRRRRRRK..','.KRHHKKRRRK.','.KRHKWWKRRK.','.KRRKWWKRRK.','.KRRRKKRRRK.','..KRRRRRRK..','...KRRRRK...','....KRRK....','.....KK.....','............','...KKKKKK...'],
    heart: ['..KKK..KKK..','.KHRRKKRRRK.','KHWHRRRRRRSK','KHHRRRRRRRSK','KRRRRRRRRRSK','.KRRRRRRRSK.','..KRRRRRSK..','...KRRRSK...','....KRSK....','.....KK.....'],
    flame: ['......K.....','.....KRK....','....KRRK....','....KHRK.K..','..KKHHRRKHK.','.KRHHYHRRRK.','.KRHYYHRRSK.','.KRYWWYYRSK.','.KRYWWYYRSK.','..KSYYYRSK..','...KKKKKK...'],
    egg: ['....KKKK....','...KWWWWK...','..KWWWWWWK..','..KWWWWWWK..','.KWWYYWWWMK.','.KWYYYYWWMK.','.KWYYYYWWMK.','.KWWYYWWMMK.','..KWWMMMMK..','...KKKKKK...'],
    moon: ['....KKKKK...','..KKYYYK....','.KYYYYK.....','.KYYYYK...Y.','KYWYYYK..YYY','KYYYYOK...Y.','KYYYYOOK...K','.KYYYYOOKKKK','.KOYYYYYYYK.','..KOOYYYOK..','....KKKK....'],
    flag: ['.KKKKKK.....','.KYKRRRKK...','.KUKRHRRRKK.','.KUKRRRRRRK.','.KUKRSSSKK..','.KUKKKKK....','.KUK........','.KUK........','.KUK........','KKUKKK......','KGGGTK......','KKKKKK......'],
    bolt: ['.....KKKKK..','....KYYYK...','...KYWWK....','..KYYWKKKKK.','.KYYYYYYYYK.','KKKKKYYYOK..','....KYOOK...','...KYOK.....','...KOK......','..KOK.......','..KK........'],
    gem: ['............','..KKKKKKKK..','.KAAAAABBBK.','KAWABBABBBVK','KBBBBBBBBBVK','.KBBBBBBBVK.','..KVBBBBVK..','...KVBBVK...','....KVVK....','.....KK.....']
  };
  const INK = { K: '#27243c', R: '#fb604e', H: '#ffa98f', S: '#bd3c44', Y: '#ffcc46', O: '#ef8a35', W: '#ffffef', M: '#d9b69a', B: '#60bbe3', V: '#3471b5', A: '#a2edff', G: '#8fd158', T: '#29745d', C: '#d8d8e5', U: '#985939' };
  window.PX_ICON = key => key === 'chest' ? CHEST : sprite(ICONS[key], INK, 2);
  document.querySelectorAll('[data-icon]').forEach(el => {
    el.innerHTML = window.PX_ICON(el.dataset.icon);
  });

  const maps = [
    ['valley', '山谷矿洞', 0],
    ['island', '灯塔海岛', 3],
    ['forest', '蘑菇森林', 7],
    ['snow', '雪山小屋', 14]
  ];
  const times = { auto: '本地时间', dawn: '清晨', day: '白天', dusk: '黄昏', night: '夜晚' };
  const weather = { auto: '随地图', clear: '晴天', rain: '小雨', leaves: '落叶', snow: '飘雪' };
  const longest = () => A.streak(A.dayFlags(), 'logged');
  function currentMap() {
    const id = lsGet('px-map', 'valley');
    return maps.find(m => m[0] === id && m[2] <= longest()) || maps[0];
  }
  const choice = (key, opts) => {
    const v = lsGet(key, 'auto');
    return Object.hasOwn(opts, v) ? v : 'auto';
  };
  dash.draw('place', el => {
    const [id, name] = currentMap();
    el.textContent = name;
    window.PX_SCENE(id, choice('px-time', times), choice('px-weather', weather));
  });
  dash.draw('streak', el => { el.textContent = `最长连签 ${longest()} 天`; });
  dash.draw('maps', el => {
    el.replaceChildren();
    const best = longest(), active = currentMap()[0];
    const grid = mk('div', 'px-spots');
    maps.forEach(([id, name, days]) => {
      const b = mk('button', 'px-spot');
      b.type = 'button'; b.disabled = days > best;
      b.dataset.place = id;
      b.setAttribute('aria-pressed', active === id);
      b.innerHTML = window.PX_PREVIEW(id);
      b.append(mk('strong', null, name), mk('span', null, b.disabled ? `连续 ${days} 天解锁` : active === id ? '当前家园' : '前往'));
      b.onclick = () => {
        if (active === id) return;
        lsSet('px-map', id);
        dash.draw('place'); dash.draw('maps');
        el.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
        window.scrollTo(0, 0);
        say(`欢迎来到${name}！`);
      };
      grid.append(b);
    });
    const options = mk('div', 'px-options');
    function addSelect(label, key, opts) {
      const field = mk('label', null, label), select = mk('select');
      select.setAttribute('aria-label', label);
      Object.entries(opts).forEach(([v, title]) => select.add(new Option(title, v)));
      select.value = choice(key, opts);
      select.onchange = () => {
        lsSet(key, select.value);
        dash.draw('place');
        window.scrollTo(0, 0);
        say(label + '已切换为' + opts[select.value] + '。');
      };
      field.append(select); options.append(field);
    }
    addSelect('光线', 'px-time', times);
    addSelect('天气', 'px-weather', weather);
    const explore = mk('button', 'px-pbtn px-explore', '逛矿洞');
    explore.type = 'button'; explore.onclick = () => window.PX_EXPLORE(explore);
    options.append(explore);
    el.append(grid, options);
  });

  const placed = () => {
    const items = lsGet('px-display', []), { dug } = digStats();
    if (!Array.isArray(items)) return [];
    return [...new Set(items)].filter(i => Number.isInteger(i) && i >= 0 && i < dug && i < ITEMS.length).slice(0, 3);
  };
  function recallTreasure(slot, from) {
    const icon = slot?.querySelector('svg');
    if (!icon || !from || reduced()) return;
    const [x, y] = center(icon);
    const dx = from[0] - x, dy = Math.max(-16, Math.min(innerHeight + 16, from[1])) - y;
    const lift = Math.min(64, Math.hypot(dx, dy) * .18);
    const flight = icon.animate([0, .25, .5, .75, 1].map(t => ({
      transform: `translate(${dx*(1-t)}px,${dy*(1-t)-4*lift*t*(1-t)}px) rotate(${360*t}deg) scale(${1.25-.25*t})`
    })), { duration:720, easing:'cubic-bezier(.35,0,.2,1)' });
    slot.classList.add('returning');
    flight.onfinish = () => {
      slot.classList.remove('returning');
      if (icon.isConnected) burst(...center(icon), ['#89e0ff','#fff7c9','#429acf'], {n:7,r:9});
    };
  }
  function putItem(i) {
    const display = placed();
    const it = ITEMS[i], showing = display.includes(i);
    if (!showing && display.length === 3) {
      say('展台满了，先点一件摆好的宝物收起来。');
      return;
    }
    const source = showing && document.querySelectorAll('.px-plinth svg')[display.indexOf(i)];
    const origin = source && center(source);
    lsSet('px-display', showing ? display.filter(n => n !== i) : display.concat(i));
    ['decor', 'exhibit', 'display-count', 'dig'].forEach(name => dash.draw(name));
    const slot = document.querySelector(`.px-slot[data-item="${i}"]`);
    slot?.focus({preventScroll:true});
    if (showing) recallTreasure(slot, origin);
    say(showing ? `${it[0]}已收回收藏柜。` : `${it[0]}摆在小屋旁边了！`);
  }
  dash.draw('exhibit', el => {
    el.replaceChildren();
    const display = placed();
    el.hidden = !display.length;
    if (el.hidden) return;
    display.forEach(i => { const item = mk('i'); item.innerHTML = itemSvg(ITEMS[i]); el.append(item); });
    el.setAttribute('aria-label', '布置家园，已摆放' + display.map(i => ITEMS[i][0]).join('、'));
    el.onclick = () => {
      document.querySelector('.px-nav [data-go=home]').click();
      document.querySelector('#decor').scrollIntoView({ block: 'center' });
      document.querySelector('.px-plinth')?.focus({ preventScroll: true });
    };
  });
  dash.draw('display-count', el => { el.textContent = `${placed().length} / 3 件`; });
  dash.draw('decor', el => {
    el.replaceChildren();
    const display = placed(), room = mk('div', 'px-room');
    for (let j=0; j<3; j++) {
      const i = display[j], it = ITEMS[i];
      const b = mk('button', 'px-plinth'); b.type = 'button';
      if (it) {
        b.innerHTML = itemSvg(it);
        b.append(mk('span', null, it[0]));
        b.setAttribute('aria-label', '收起' + it[0]);
        b.onclick = () => putItem(i);
      } else {
        b.append(mk('b', null, '＋'), mk('span', null, '选宝物'));
        b.onclick = () => {
          const next = document.querySelector('.px-slot[data-s="got"][aria-pressed="false"], .px-slot[data-s="ready"]');
          if (next) { next.scrollIntoView({block:'center'}); next.focus({ preventScroll:true }); }
          else say('先完成一天的饮食记录，再来挖宝吧。');
        };
      }
      room.append(b);
    }
    el.append(room, mk('p', 'px-phint', '点收藏柜里的宝物摆到家园，再点展台或原来的格子，让它飞回收藏柜。'));
  });
  // where the latest day stands on the way to the next treasure
  const nextLine = (fl) => {
    const f = fl[fl.length - 1], L = DIG(); if (!f) return '记下第一天的三餐，热量不超过 ' + fmt(L) + ' 千卡，就会埋下第一件。';
    const day = md(f.date);
    if (!f.closed) return `${day} 还没吃完：晚饭记上后，全天热量不超过 ${fmt(L)} 千卡，就再埋一件` + (isFinite(f.k) ? `（现在 ${fmt(f.k)}，还有 ${fmt(Math.max(0, L - f.k))} 的余量）。` : '。');
    if (digOK(f)) return `${day} 不超过 ${fmt(L)} 千卡，已经埋下一件了 ✓`;
    return `${day} 超了 ${fmt(Math.round(f.k - L))} 千卡，这天没有宝物。下一天热量不超过 ${fmt(L)} 就能再埋一件。`;
  };
  let popIdx = -1;
  let chime;
  function ringSteel(beats) {
    if (!window.AudioContext) return;
    try {
      chime ||= new AudioContext();
      if (chime.state === 'suspended') chime.resume().catch(() => {});
      const start = chime.currentTime;
      beats.forEach((ms, i) => {
        const t = start + ms / 1000, block = i > 1;
        const pitch = [1030, 1320, 1550, 1850][i], tail = block ? .34 : .18;
        for (const ratio of [1, 1.52, 2.63]) {
          const note = chime.createOscillator(), level = chime.createGain();
          note.frequency.setValueAtTime(pitch * ratio * (block ? 1.04 : 1.7), t);
          note.frequency.exponentialRampToValueAtTime(pitch * ratio, t + (block ? .012 : .09));
          level.gain.setValueAtTime(.0001, t);
          level.gain.exponentialRampToValueAtTime((block ? .043 : .034) / ratio, t+.005);
          level.gain.exponentialRampToValueAtTime(.0001, t+tail);
          note.connect(level); level.connect(chime.destination);
          note.start(t); note.stop(t+tail+.01);
        }
      });
    } catch {}
  }
  function strike(explorer) {
    if (explorer.classList.contains('performing')) return;
    const beats = [320, 700, 1120, 1500];
    explorer.classList.add('performing');
    if (!reduced()) {
      const slash = '<path fill="#64d9ff" d="M9 -2Q27 9 11 26Q32 10 9 -2"/><path fill="#f5ffff" d="M11 1Q23 11 8 24Q27 13 11 1"/>';
      const sparks = '<circle r="6" stroke="#ffae36" stroke-width=".7" fill="none"/>' +
        '<path fill="#ffaf27" d="M-1-2L-6-8L0-3L4-10L2-2L12-4L4 0L10 7L2 3L-1 9L-2 3L-8 5L-4 0L-8-2Z"/>' +
        '<path fill="#fffbd5" d="M-1-1L0-7L1-1L9 0L1 1L0 6L-1 1L-5 0Z"/>';
      digBtn.innerHTML = `<svg class="px-duel" viewBox="-4 0 15 19" aria-hidden="true">
        <g class="px-pose">
          <g transform="translate(3 12)"><g class="px-blade">
            <path fill="#28213d" d="M-3-1H2V-3H4V-1H14V-2H17V0H15V1H4V3H2V1H-3Z"/>
            <path fill="#7bdcff" d="M4-1H14V-2H17V-1H15V0H4Z"/>
            <path fill="#fff" d="M4 0H15V1H4Z"/><path fill="#ffc139" d="M2-2H3V2H2Z"/>
            <path fill="#ffccaa" d="M-1-1H1V1H-1Z"/>
          </g></g>
        </g>
        <g class="px-slice" style="animation-delay:${beats[0]}ms">${slash}</g>
        <g transform="translate(0 24) scale(1 -1)"><g class="px-slice" style="animation-delay:${beats[1]}ms">${slash}</g></g>
        <g transform="translate(10 5)"><g class="px-clash" style="animation-delay:${beats[2]}ms">${sparks}</g></g>
        <g transform="translate(13 7)"><g class="px-clash" style="animation-delay:${beats[3]}ms">${sparks}</g></g>
      </svg>`;
      digBtn.querySelector('.px-pose').prepend(explorer.querySelector('.px-miner').cloneNode(true));
    }
    ringSteel(beats);
    setTimeout(() => {
      digBtn.replaceChildren();
      explorer.classList.remove('performing');
    }, 2000);
  }
  const doDig = (from) => {
    const exg = document.querySelector('.px-sky .explorer');
    if (exg && from === digBtn) strike(exg);
    else if (exg && !reduced()) {
      exg.classList.remove('digging');
      void exg.getBoundingClientRect();
      exg.classList.add('digging');
      clearTimeout(exg.timer);
      exg.timer = setTimeout(() => exg.classList.remove('digging'), 1500);
    }
    const s = digStats();
    if (s.left <= 0) { say(s.earned ? `地下的宝物都挖完啦。哪天全天不超过 ${fmt(DIG())} 千卡，地底会再埋一件` : `地下还没有宝物。哪天全天不超过 ${fmt(DIG())} 千卡，就会埋下第一件`); return; }
    const idx = s.dug, it = ITEMS[idx % ITEMS.length], round = Math.floor(idx / ITEMS.length);
    lsSet('px-dug', s.dug + 1); popIdx = idx % ITEMS.length;
    const ex = document.querySelector('.px-sky .explorer .sway');
    const p = ex && ex.getBoundingClientRect().width ? center(ex) : from ? center(from) : null;
    if (p && from !== digBtn) burst(p[0], p[1]);
    dash.draw('dig'); dash.draw('dig-count'); dash.draw('remaining');
    if (from?.matches('.px-dighead button, .px-slot')) {
      const slot = document.querySelector('.px-slot.pop');
      slot?.focus({ preventScroll: true });
      if (slot) burst(...center(slot));
    }
    say(`挖到了「${it[0]}」！${round ? '又一个，收藏柜里已经有 ' + (round + 1) + ' 个了' : it[6]}（${it[5]}层）`);
  };
  dash.draw('dig-count', (el) => { if (!ready()) { el.textContent = '—'; return; } const s = digStats(); el.textContent = `地下 ${s.left} 件 · 已挖 ${s.dug}`; });
  dash.draw('dig', (el) => {
    el.replaceChildren(); if (!ready()) return;
    const s = digStats();
    // three counters, then the treasure still under ground
    const stats = mk('div', 'px-digstats');
    [['地下还埋着', s.left, '件', 'left'], ['已经挖出', s.dug, '件', 'dug'], ['达标天数', s.earned, '天', 'days']].forEach(([l, v, u, k]) => {
      const c = mk('div', 'px-dstat'); c.dataset.k = k; const n = mk('b', null, String(v)); c.append(mk('span', null, l), n, mk('small', null, u)); stats.append(c);
    });
    el.append(stats);
    const under = mk('div', 'px-under'); under.setAttribute('role', 'img');
    under.setAttribute('aria-label', s.left ? `地下埋着 ${s.left} 件宝物` : '地下暂时没有宝物');
    if (s.left) {
      const show = Math.min(s.left, 8);
      for (let i = 0; i < show; i++) { const c = mk('i'); c.innerHTML = CHEST; c.style.animationDelay = (i * 0.12) + 's'; under.append(c); }
      if (s.left > show) under.append(mk('span', 'more', '+' + (s.left - show)));
    } else under.append(mk('span', 'empty', s.earned ? '地下空了，宝物都在收藏柜里' : '地下还是空的'));
    el.append(under);
    const head = mk('div', 'px-dighead');
    head.append(mk('span', 'px-dignext', nextLine(s.fl)));
    const b = mk('button', 'px-pbtn', s.left ? `⛏ 挖一件（还剩 ${s.left}）` : '地下空了'); b.type = 'button'; b.disabled = !s.left;
    b.onclick = () => doDig(b); head.append(b); el.append(head);
    const shelf = mk('div', 'px-shelf'), display = placed();
    const counts = ITEMS.map((_, i) => s.dug > i ? Math.floor((s.dug - 1 - i) / ITEMS.length) + 1 : 0);
    ITEMS.forEach((it, i) => {
      const got = counts[i] > 0, nextUp = !got && i === s.dug % ITEMS.length && s.left > 0;
      const sl = mk('button', 'px-slot'); sl.type = 'button';
      sl.dataset.s = got ? 'got' : nextUp ? 'ready' : 'lock';
      if (got) {
        sl.dataset.item = i;
        sl.setAttribute('aria-pressed', display.includes(i));
        sl.innerHTML = itemSvg(it);
        sl.append(document.createTextNode(it[0]), mk('small', null, display.includes(i) ? '已摆放' : it[5]));
        if (counts[i] > 1) sl.append(mk('span', 'n', '×' + counts[i]));
        sl.onclick = () => putItem(i);
      }
      else if (nextUp) { sl.append(mk('span', null, '？'), mk('small', null, '点我挖')); sl.style.fontSize = '20px'; sl.onclick = () => doDig(sl); }
      else {
        const lock = mk('i', 'px-lock');
        sl.append(lock, mk('small', null, it[5] + '层')); sl.disabled = true;
      }
      sl.setAttribute('aria-label', got ? it[0] + (display.includes(i) ? '，收回收藏柜' : '，摆到家园') : nextUp ? '下一件宝物，点一下挖出来' : '还没解锁，' + it[5] + '层');
      if (got && i === popIdx) sl.classList.add('pop');
      shelf.append(sl);
    });
    popIdx = -1; el.append(shelf);
    el.append(mk('p', 'px-phint', `记录完晚餐且全天热量不超过 ${fmt(DIG())} 千卡，就会多一件宝物。收藏和摆放保存在这台设备。`));
  });
  // a tap target over the explorer on the rope (only where it sits in the empty edge, so it covers no panel)
  const digBtn = mk('button', 'px-digbtn'); digBtn.type = 'button'; digBtn.hidden = true; digBtn.setAttribute('aria-label', '点小人，派他下去挖宝');
  digBtn.onclick = () => doDig(digBtn);
  document.body.append(digBtn);
  let digRaf = 0;
  const placeDig = () => {
    digRaf = 0; const ex = document.querySelector('.px-sky .explorer .sway');
    if (!ex) { digBtn.hidden = true; return; }
    const r = ex.getBoundingClientRect();
    const tour = document.querySelector('.px').classList.contains('exploring');
    const edge = tour ? 0 : document.querySelector('main').getBoundingClientRect().right;
    const room = document.documentElement.clientWidth - edge - 2;
    if (!r.width || room < 18 || r.bottom < 0 || r.top > window.innerHeight) { digBtn.hidden = true; return; }
    const w = Math.min(48, room), h = Math.max(44, r.height + 16);
    const cx = Math.min(Math.max(r.left + r.width / 2, edge + 2 + w / 2), document.documentElement.clientWidth - w / 2);
    digBtn.style.left = (cx - w / 2) + 'px'; digBtn.style.top = (r.top + r.height / 2 - h / 2) + 'px'; digBtn.style.width = w + 'px'; digBtn.style.height = h + 'px';
    digBtn.hidden = false;
  };
  const queueDig = () => { if (!digRaf) digRaf = requestAnimationFrame(placeDig); };
  document.addEventListener('scroll', queueDig, true); window.addEventListener('resize', queueDig);
  document.addEventListener('px-camera', queueDig);
  dash.draw('remaining', el => { el.textContent = `挖宝 · ${digStats().left}`; });
  document.querySelector('#mine-dig').onclick = e => doDig(e.currentTarget);
  setTimeout(queueDig, 300);

  // ================= 3. 睡觉模式 =================
  const hm = (h) => { const t = Math.round(h * 60) % 1440; return pad(Math.floor(t / 60)) + ':' + pad(t % 60); };
  const planFor = (night) => {
    let p = null; (window.PX_SLEEP_PLAN || []).forEach(x => { if (night >= x[0]) p = x; });
    if (p) return { out: p[1], wake: p[2] };
    return { out: hm(T.bed != null ? T.bed : 23.5), wake: hm(T.wake != null ? T.wake : 7.5) };
  };
  const toM = (s, after) => { const m = /^(\d{1,2}):(\d{2})/.exec(s); let v = +m[1] * 60 + (+m[2]); if (v < 720 || after) v += 1440; return v; };
  const bedNow = () => {
    const n = new Date(), h = n.getHours(), mins = n.getMinutes();
    const ds = today(); const night = h < 12 ? addDays(ds, -1) : ds; const p = planFor(night);
    const out = toM(p.out), wake = toM(p.wake, true), phone = out - 30, now = (h < 12 ? h + 24 : h) * 60 + mins;
    let mode = null;
    if (now >= phone - 60 && now < phone) mode = 'soon';
    else if (now >= phone && now < out) mode = 'phone';
    else if (now >= out && now < Math.min(wake, out + 300)) mode = 'late';
    if (window.PX_BED_FORCE !== undefined) mode = window.PX_BED_FORCE;
    return { mode, out: p.out, wake: p.wake, phoneAt: hm(phone / 60), toPhone: phone - now, toOut: out - now, pastOut: now - out };
  };
  const short = (m) => m >= 60 ? Math.floor(m / 60) + '时' + pad(m % 60) + '分' : m + '分';
  const dur = (m) => m >= 60 ? Math.floor(m / 60) + ' 小时' + (m % 60 ? ' ' + (m % 60) + ' 分' : '') : m + ' 分钟';
  let pokeI = 0;
  window.PX_BED = {
    mode: () => { const b = bedNow(); return b.mode === 'phone' || b.mode === 'late' ? b.mode : null; },
    line: () => { const b = bedNow(); return b.mode === 'late' ? `过了熄灯时间 ${dur(Math.max(1, b.pastOut))}，我都睡了，你也快去` : `放手机时间到了，${b.out} 熄灯，还有 ${dur(Math.max(1, b.toOut))}`; },
    // a little nightcap on the crab's head
    cap: (svg) => { if (!svg) return; const NS = 'http://www.w3.org/2000/svg'; [[3, 0, 8, 1, '#29adff'], [11, 0, 1, 1, '#29adff'], [12, 0.5, 1, 1, '#fff1e8'], [2, 1, 10, 0.4, '#fff1e8']].forEach(([x, y, w, h, c]) => { const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', x * 8); r.setAttribute('y', y * 8); r.setAttribute('width', w * 8); r.setAttribute('height', h * 8); r.style.fill = c; svg.append(r); }); },
    poke: () => {
      const b = bedNow(); if (b.mode !== 'phone' && b.mode !== 'late') return false;
      const L = b.mode === 'late'
        ? ['我都睡着了，你怎么还醒着', `明早 ${b.wake} 照常起，别赖床`, '眼睛闭上，数螃蟹：一只、两只……', '今晚睡晚了不要紧，明早按时起就行']
        : ['手机放远一点，我先钻被窝了', `明早 ${b.wake} 起，现在睡刚刚好`, '短视频明天还在，觉错过了就补不回来', `还有 ${dur(Math.max(1, b.toOut))} 熄灯，先去刷牙`];
      say(L[(pokeI++) % L.length]); return true;
    }
  };
  let lastMode;
  const applyBed = () => {
    const b = bedNow(), on = b.mode === 'phone' || b.mode === 'late';
    const root = document.querySelector('.px'); if (root) root.classList.toggle('px-bed', on);
    let veil = document.querySelector('.px-veil'); if (!veil) { veil = mk('div', 'px-veil'); veil.setAttribute('aria-hidden', 'true'); document.body.append(veil); }
    veil.hidden = !on;
    if (b.mode !== lastMode) { lastMode = b.mode; dash.draw('mascot'); }
    dash.draw('bedbar');
  };
  dash.draw('bedbar', (el) => {
    el.replaceChildren(); const b = bedNow(); if (!b.mode) return;
    const c = mk('button', 'px-bedchip'); c.type = 'button'; c.dataset.m = b.mode;
    if (b.mode === 'soon') c.append(document.createTextNode('☾ 离放手机还有'), mk('b', null, short(Math.max(1, b.toPhone))));
    else if (b.mode === 'phone') c.append(document.createTextNode('☾ 熄灯倒计时'), mk('b', null, pad(Math.floor(Math.max(0, b.toOut) / 60)) + ':' + pad(Math.max(0, b.toOut) % 60)));
    else c.append(document.createTextNode('☾ 已过熄灯'), mk('b', null, short(Math.max(1, b.pastOut))));
    const label = mk('span', null, c.firstChild.textContent);
    c.firstChild.replaceWith(label);
    c.setAttribute('aria-label', b.mode === 'soon' ? `${b.phoneAt} 放手机，${b.out} 熄灯` : `今晚 ${b.out} 熄灯，明早 ${b.wake} 起`);
    c.onclick = () => { if (!window.PX_BED.poke()) say(`今晚 ${b.phoneAt} 放手机，${b.out} 熄灯，明早 ${b.wake} 起`); };
    el.append(c);
  });
  applyBed(); setInterval(applyBed, 20 * 1000);

  // ================= 4. 喝水打卡 =================
  const CUPS = 8, wKey = (d) => 'px-water-' + d;
  const cupSvg = (on) => sprite(['X......X', 'XWWWWWWX', 'XWWWWWWX', '.XWWWWX.', '.XWWWWX.', '.XWWWWX.', '..XXXX..'].map((r, i) => on ? r.replace(/W/g, i === 1 ? 'S' : 'W') : r.replace(/W/g, 'E')), { X: '#1d2b53', W: '#29adff', S: '#c7f0ff', E: '#fff' }, 4);
  const chatCups = (d, values = window.PX_CHECK(d)) => Math.max(0, Math.min(CUPS, Math.round(values.water || 0)));
  const cupsOn = (d, chat = chatCups(d)) => Math.max(chat, Math.min(CUPS, Number(lsGet(wKey(d), A.qGet(d).water ? CUPS : 0)) || 0));
  A.undoCheckin = (d, id, revision) => {
    const q = A.qGet(d);
    q.ignored = { ...q.ignored, [id]: revision };
    q[id] = false;
    if (id === 'water') {
      const n = q.beforeWater ?? Math.min(lsGet(wKey(d), 0), CUPS - 1);
      delete q.beforeWater;
      lsSet(wKey(d), n);
    }
    A.qSet(d, q);
    if (id === 'water') dash.draw('water');
    A.refreshQuests(d, id);
    if (id === 'water') say('已在本机撤回这项打卡。');
  };
  A.toggleWater = d => {
    const restore = A.qGet(d).beforeWater ?? CUPS - 1;
    setWater(d, cupsOn(d) === CUPS ? Math.max(chatCups(d), restore) : CUPS, true);
  };
  function setWater(d, n, manual = false) {
    if (d !== A.selDate() || d > today()) return A.rollover();
    const was = cupsOn(d);
    if (n < chatCups(d) || n > CUPS || n === was) return;
    const q = A.qGet(d);
    if (manual && n === CUPS) q.beforeWater = was;
    else delete q.beforeWater;
    q.water = n === CUPS;
    lsSet(wKey(d), n);
    A.qSet(d, q);
    dash.draw('water');
    A.refreshQuests(d, 'water');
    const cups = document.querySelector('.px-cups');
    if (q.water) cups.classList.add('full');
    if (n > was) burst(...center(cups.children[n - 1]), ['#358fc3', '#6cd0ff', '#fff'], { n: 8, r: 8 });
    if (!q.water) say(n > was ? `咕嘟！第 ${n} 杯，还差 ${CUPS - n} 杯。` : `撤回成功，现在是 ${n} 杯。`);
  }
  dash.draw('water', el => {
    const focused = document.activeElement?.dataset.water;
    el.replaceChildren();
    const d = A.selDate(), chat = chatCups(d), n = cupsOn(d, chat);
    const row = mk('div', 'px-cups');
    row.setAttribute('role', 'group'); row.setAttribute('aria-label', `已喝 ${n} 杯水`);
    for (let i = 0; i < CUPS; i++) {
      const b = mk('button', 'px-cup');
      b.type = 'button'; b.innerHTML = cupSvg(i < n); b.dataset.water = i;
      b.disabled = d > today() || i < chat;
      b.setAttribute('aria-label', b.disabled ? `第 ${i + 1} 杯，${i < chat ? '聊天已记' : i < n ? '已喝' : '未喝'}` :
        i < n ? `撤回到 ${i} 杯` : `喝到第 ${i + 1} 杯`);
      b.onclick = () => setWater(d, i < n ? i : i + 1);
      row.append(b);
    }
    const left = mk('div', 'px-water-info');
    const label = mk('div');
    label.append(mk('strong', null, '喝水'), mk('b', null, `${n} / ${CUPS} 杯`));
    if (chat) label.append(mk('small', null, `聊天已记 ${chat} 杯`));
    left.append(label, row); el.append(left);
    if (d > today()) { el.append(mk('span', 'px-archive', '当日记录')); return; }
    const minus = mk('button', 'px-subtract', '−');
    minus.type = 'button'; minus.setAttribute('aria-label', '减一杯');
    minus.dataset.water = 'minus'; minus.disabled = n <= chat;
    minus.onclick = () => setWater(d, n - 1);
    const add = mk('button', 'px-pbtn px-add', n === CUPS ? '已喝满' : '+1 杯');
    add.type = 'button'; add.dataset.water = 'plus'; add.disabled = n >= CUPS;
    add.onclick = () => setWater(d, n + 1);
    el.append(minus, add);
    if (focused) (el.querySelector(`[data-water="${focused}"]:enabled`) || (add.disabled ? minus : add)).focus({preventScroll:true});
  });

  // ================= 5. 每日小挑战 =================
  // [title, why, short name for the card, crossed out?]
  const CARDS = [
    ['早饭加一个鸡蛋', '多 6 克蛋白质，上午不容易饿', '加个鸡蛋'],
    ['晚饭先吃一碗青菜', '先吃菜再吃饭，主食自然少一点', '青菜先吃'],
    ['今天不喝含糖饮料', '奶茶、可乐换成水或无糖茶', '无糖日', 1],
    ['午饭后散步 15 分钟', '帮血糖平稳，也顺便晒太阳', '饭后散步'],
    ['每餐七八分饱就停', '放下筷子前问自己：还饿吗', '七八分饱'],
    ['主食换一半粗粮', '玉米、红薯、杂粮饭都算', '粗粮主食'],
    ['加餐选水果或酸奶', '不选饼干和薯片', '健康加餐'],
    ['今天吃一份鱼或豆腐', '优质蛋白，脂肪也不高', '鱼和豆腐'],
    ['起床 30 分钟内晒太阳', '帮生物钟往前拨', '晒太阳'],
    ['下午 2 点后不喝咖啡', '奶茶和浓茶也算', '戒午后咖啡', 1],
    ['晚饭后不再吃零食', '饿了就喝杯牛奶', '晚饭后封口', 1],
    ['吃饭时放下手机', '细嚼慢咽，吃够 15 分钟', '专心吃饭', 1],
    ['今天走够 8000 步', '饭后走走最容易凑够', '八千步'],
    ['睡前 30 分钟不刷短视频', '换成听歌或看几页书', '睡前放手机'],
    ['喝一杯牛奶或豆浆', '补蛋白质也补钙', '一杯牛奶'],
    ['午睡不超过 20 分钟', '睡久了晚上更难睡着', '短午睡'],
    ['做 10 分钟拉伸', '肩颈和腰背，坐久了最需要', '拉伸十分钟'],
    ['外卖选清蒸、白灼', '不选油炸和红烧', '清淡外卖'],
    ['每坐 1 小时起来走 2 分钟', '倒杯水、上个厕所都算', '久坐起身'],
    ['今天吃够两拳蔬菜', '午饭、晚饭各一拳', '两拳蔬菜']
  ];
  // one 12x12 picture per card, same order
  const ART = [
    ["............", "...WWWWW....", "..WWWWWWWW..", ".WWWWWWWWWW.", ".WWWWOOWWWW.", "WWWWOOOOWWW.", "WWWWOYOOWWWW", ".WWWOOOOWWWW", ".WWWWOOWWWW.", "..WWWWWWWW..", "...WWWWWW...", "............"],
    ["............", "...G.gG.G...", "..GgGGgGgG..", ".GGGgGGGgGG.", "KKKKKKKKKKKK", ".KWWWWWWWWK.", ".KWWLWWWWWK.", "..KWWWWWWK..", "...KWWWWK...", "....KKKK....", "...KKKKKK...", "............"],
    [".......K....", "......K.....", "..KKKKKKKK..", "..KPPPPPPK..", "..KWWWWWWK..", "..KPPPPPPK..", "...KPPPPK...", "...KPNPNK...", "...KPPPPK...", "...KNPNPK...", "....KKKK....", "............"],
    ["............", "............", "....KKKK....", "....KRRK....", "....KRRKK...", "....KRWRRK..", "...KRRWRRRK.", "..KRRRRRRRRK", ".KRRRRRRRRRK", ".KWWWWWWWWWK", ".KKKKKKKKKKK", "............"],
    ["............", "............", "....WWWW....", "..WWWWWWWW..", ".WWWWWWWWWW.", "KKKKKKKKKKKK", ".KBBBBBBBBK.", ".KBWBBWBBBK.", "..KBBBBBBK..", "...KBBBBK...", "....KKKK....", "............"],
    [".....YY.....", "....YOYY....", "...YYYOYY...", "...YOYYYY...", "..gYYYOYYg..", "..gYOYYYYg..", "..ggYYYOgg..", "...gYYYYg...", "...ggYYgg...", "....gggg....", ".....gg.....", "............"],
    ["......g.....", ".....gN.G...", "....KNKGG...", "..KKRRKKK...", ".KRRRWRRRK..", ".KRRWRRRRK..", ".KRRRRRRRK..", ".KRRRRRRRK..", "..KRRRRRK...", "...KRKRK....", "....K.K.....", "............"],
    ["............", "............", "....KKKK..K.", "..KKBBBBKKBK", ".KWKBBBBBBBK", ".KBBBBLBBBK.", ".KBBBBBBBBBK", "..KKBBBBKKBK", "....KKKK..K.", "............", "............", "............"],
    [".....Y......", "..Y..Y..Y...", "...Y.Y.Y....", "....OOOO....", "YY.OYYYYO.YY", "...OYYYYO...", "...OYYYYO...", "....OOOO....", "...Y.Y.Y....", "..Y..Y..Y...", ".....Y......", "............"],
    ["....W.W.....", "...W.W......", "............", "..KKKKKKKK..", "..KNNNNNNKKK", "..KWWWWWWK.K", "..KWWWWWWK.K", "..KWWWWWWKKK", "...KWWWWK...", "...KKKKKK...", ".KKKKKKKKKK.", "............"],
    ["............", "...KKKKK....", "..KOOOOOKK..", ".KOONOOOOOK.", ".KOOOOONOOK.", ".KONOOOOOOK.", ".KOOOONOOOK.", ".KOOOOOOONK.", "..KONOOOOK..", "...KKKKKK...", "............", "............"],
    ["...KKKKKK...", "...KLLLLK...", "...KBBBBK...", "...KBWBBK...", "...KBBBBK...", "...KBBBBK...", "...KBBBBK...", "...KBBBBK...", "...KLLLLK...", "...KLKKLK...", "...KKKKKK...", "............"],
    [".KK.........", "KNNK........", "KNNK...KK...", "KNNK..KNNK..", ".KK...KNNK..", ".KK...KNNK..", ".......KK...", ".......KK...", "..KK........", ".KNNK.......", ".KNNK.......", "..KK........"],
    ["...YYYY.....", "..YYYY......", ".YYYY....W..", ".YYY.....W..", "YYYY...WWWWW", "YYYY.....W..", "YYYY.....W..", ".YYYY.......", ".YYYYY....Y.", "..YYYYYYY...", "...YYYYY....", "............"],
    ["....KKKK....", "...KWWWWK...", "..KWWWWWWK..", "..KKKKKKKK..", "..KWWWWWWK..", "..KWBBBBWK..", "..KWBWWBWK..", "..KWBBBBWK..", "..KWWWWWWK..", "..KWWWWWWK..", "..KKKKKKKK..", "............"],
    ["........KKK.", "..........K.", ".........K..", "........KKK.", "...KKK......", ".....K......", "....KKK.....", ".KKKKKKKKKK.", "KWWWWWWWWWWK", "KWLWWWWWWLWK", "KWWWWWWWWWWK", ".KKKKKKKKKK."],
    ["K..........K", ".K...KK...K.", "..K.KWWK.K..", "...KKWWKK...", ".....KK.....", "....KRRK....", "....KRRK....", "....KRRK....", "....KBBK....", "...KB..BK...", "..KB....BK..", "..KK....KK.."],
    ["...W..W..W..", "..W..W..W...", "...W..W..W..", "............", ".KKKKKKKKKK.", "KLLLLLLLLLLK", ".KLLLLLLLLK.", "KKLLLLLLLLKK", ".KLLLLLLLLK.", ".KLLLLLLLLK.", "..KKKKKKKK..", "............"],
    [".KKKKKKKKKK.", "..KWWWWWWK..", "..KYYYYYYK..", "...KYYYYK...", "....KYYK....", ".....KK.....", "....KWYK....", "...KWWYWK...", "..KWWYYYWK..", "..KYYYYYYK..", ".KKKKKKKKKK.", "............"],
    ["...gg.gg....", "..gGGgGGg...", ".gGGGGGGGg..", ".gGGgGGGGg..", "..gGGGGgg...", "...ggGgg....", ".....GG.....", ".....GG.....", "....GGGG....", "....GGG.....", "............", "............"]
  ];
  const APAL = { K: '#1d2b53', W: '#fff1e8', Y: '#ffec27', O: '#ffa300', R: '#ff004d', G: '#00e436', g: '#008751', B: '#29adff', N: '#ab5236', L: '#c2c3c7', P: '#ff77a8' };
  const RAR = { c: ['普通', 1], r: ['稀有', 2], e: ['史诗', 3] };
  const rarOf = (i) => [9, 10, 12, 13].includes(i) ? 'e' : [0, 6, 14, 15, 18].includes(i) ? 'c' : 'r';
  const NO_X = '<path d="M1.5 1.5L10.5 10.5M10.5 1.5L1.5 10.5" stroke="#ff004d" stroke-width="1.4" stroke-linecap="square" opacity=".9"/>';
  const cardArt = (i) => sprite(ART[i], APAL, 1, CARDS[i][3] ? NO_X : '');
  const XP_CARD = 15, cKey = (d) => 'px-chal-' + d;
  const idxOf = (d) => { let h = 7; for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % CARDS.length; };
  const chatDone = (d) => { const c = window.PX_CHECK ? window.PX_CHECK(d) : {}; return (c.challenge || 0) >= 1; };
  // done = tapped here OR told me in chat
  const chalState = (d) => {
    const mine = lsGet(cKey(d), {}) || {}, st = Object.assign({}, mine);
    if (chatDone(d)) { st.open = true; st.done = true; st.chat = !mine.done; }
    return st;
  };
  window.PX_BONUS_XP = () => {
    const seen = new Set(); let n = 0;
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('px-chal-') === 0) seen.add(k.slice(8)); } } catch (e) {}
    Object.keys(mem).forEach(k => { if (k.indexOf('px-chal-') === 0) seen.add(k.slice(8)); });
    ckDates('challenge').forEach(d => seen.add(d));
    seen.forEach(d => { if (chalState(d).done) n++; });
    return n * XP_CARD;
  };
  const cardEl = (i, st) => {
    const r = rarOf(i), c = CARDS[i];
    const card = mk('button', 'px-tcard'); card.type = 'button'; card.dataset.rar = r; card.dataset.open = st.open ? '1' : '0';
    if (st.done) card.dataset.done = '1';
    const inner = mk('div', 'in');
    const back = mk('div', 'face back'); back.innerHTML = crabSvg('idle'); back.append(mk('b', null, '?'));
    const front = mk('div', 'face front');
    const top = mk('div', 'top'); top.append(mk('span', null, 'No.' + pad(i + 1)), mk('span', 'rar', '★'.repeat(RAR[r][1])));
    const pic = mk('div', 'pic'); pic.innerHTML = cardArt(i);
    front.append(top, pic, mk('div', 'nm', c[2]), mk('div', 'rl', RAR[r][0]));
    if (st.done) front.append(mk('span', 'stamp', '完成'));
    inner.append(back, front); card.append(inner);
    card.setAttribute('aria-label', st.open ? `挑战卡 No.${pad(i + 1)}「${c[2]}」，${RAR[r][0]}` : '翻开挑战卡');
    return card;
  };
  dash.draw('challenge', (el) => {
    el.replaceChildren();
    const d = A.selDate(), st = chalState(d), i = idxOf(d), c = CARDS[i], r = rarOf(i);
    const box = mk('div', 'px-card'), card = cardEl(i, st), txt = mk('div');
    if (!A.isToday()) {
      card.disabled = !st.done;
      txt.append(mk('h3', null, st.open ? c[0] : '当日挑战'), mk('p', null, st.open ? c[1] : d > today() ? '当天可以翻开。' : '当天没有翻开挑战卡。'));
      if (st.done) txt.append(mk('span', 'done', st.chat ? `✓ 聊天里记的 +${XP_CARD} XP` : `✓ 完成 +${XP_CARD} XP`));
    } else if (!st.open) {
      txt.append(mk('h3', null, '今天会抽到什么？'), mk('p', null, '每天一张，完成可得 15 经验。'));
      let busy = false;
      const open = () => {
        if (d !== today()) return A.rollover();
        if (busy) return; busy = true; lsSet(cKey(d), { open: true });
        const after = () => {
          if (d !== A.selDate() || !card.isConnected) return;
          dash.draw('challenge');
          const nc = el.querySelector('.px-tcard');
          if (nc && !reduced()) {
            nc.classList.add('shine');
            if (r !== 'c') burst(...center(nc), r === 'e' ? ['#ffec27', '#ffa300', '#fff1e8', '#ff77a8'] : ['#29adff', '#fff1e8', '#83769c']);
          }
          el.querySelector('.px-pbtn')?.focus({ preventScroll: true });
          say(`翻到${RAR[r][0]}卡「${c[2]}」！`);
        };
        if (reduced()) return after();
        card.dataset.open = '1'; setTimeout(after, 650);
      };
      card.onclick = open; const b = mk('button', 'px-pbtn', '翻开'); b.type = 'button'; b.onclick = open; txt.append(b);
    } else {
      txt.append(mk('h3', null, c[0]), mk('p', null, c[1]));
      if (st.done) txt.append(mk('span', 'done', st.chat ? `✓ 聊天里记的 +${XP_CARD} XP` : `✓ 完成 +${XP_CARD} XP`));
      else {
        const b = mk('button', 'px-pbtn', '我做到了'); b.type = 'button';
        b.onclick = () => {
          if (d !== today()) return A.rollover();
          lsSet(cKey(d), { open: true, done: true }); dash.draw('challenge'); dash.draw('level');
          const nc = el.querySelector('.px-tcard'); if (nc && !reduced()) nc.classList.add('stamped');
          burst(...center(nc || b), ['#00e436', '#ffec27', '#29adff', '#ff77a8']); say(`挑战完成！经验 +${XP_CARD}`);
        };
        txt.append(b);
      }
      card.onclick = () => { if (!reduced()) { card.classList.remove('wig'); void card.offsetWidth; card.classList.add('wig'); } say('今天的挑战：' + c[0] + '。' + c[1]); };
    }
    if (st.done) card.onclick = () => {
      card.classList.remove('gilded');
      void card.offsetWidth;
      card.classList.add('gilded');
      if (!reduced()) burst(...center(card), ['#ffd454','#fff8b5','#fa9530']);
      clearTimeout(card.goldTimer);
      card.goldTimer = setTimeout(() => card.classList.remove('gilded'), 2100);
    };
    box.append(card, txt); el.append(box);
  });

  // ================= 6. 回看某一天 =================
  window.PX_RECAP = (ds) => {
    const r = A.rowFor(ds); if (!r) return md(ds) + '：这天没有记录。';
    const f = A.dayFlags().find(x => x.date === ds) || {}, k = num(r.kcal), p = num(r.protein_g);
    let a = md(ds) + '：';
    if (!isFinite(k)) a += '这天只记了睡眠。';
    else if (!f.closed) a += `目前 ${fmt(k)} 千卡，这天还没吃完。`;
    else if (k > T.kcalHi) a += `吃了 ${fmt(k)} 千卡，超了 ${fmt(Math.round(k - T.kcalHi))}。`;
    else if (k < T.kcalLo) a += `吃了 ${fmt(k)} 千卡，比目标少一点。`;
    else a += `${fmt(k)} 千卡，正好在目标里。`;
    const ms = A.mealRows().filter(m => String(m.date) === ds && isFinite(num(m.protein_g)));
    if (isFinite(k) && f.closed && isFinite(p)) {
      const best = ms.slice().sort((x, y) => num(y.protein_g) - num(x.protein_g))[0];
      const bit = best ? `${MEAL[best.meal] || best.meal}的蛋白质最多（${fmt(num(best.protein_g))} 克）` : '';
      a += p >= A.proteinMin ? (bit ? bit + '，全天达标了。' : '蛋白质达标了。') : (bit ? bit + '，' : '') + `还差 ${A.proteinGap(p)} 克蛋白质达标。`;
    }
    const b = A.toH(r.bedtime, false);
    if (isFinite(b)) {
      const tgt = A.toH(planFor(addDays(ds, -1)).out, false), late = Math.round((b - tgt) * 60);
      a += late > 15 ? ` 前一晚 ${r.bedtime} 才睡，比计划晚了 ${dur(late)}。` : ` 前一晚 ${r.bedtime} 睡，准时。`;
    }
    return a;
  };

  let ckSig = '';
  function ckRedraw() {
    const sig = JSON.stringify([dash.data('checkins')?.status, ckRows().map(ckOf)]);
    if (sig === ckSig) return;
    ckSig = sig;
    ['week', 'quests', 'quest-count', 'water', 'water-count', 'challenge', 'level', 'review'].forEach(n => dash.draw(n));
  }
  ckRedraw();
  dash.draw('summary');
  if (typeof dash.onData === 'function') dash.onData(ckRedraw);
  let tries = 0;
  function ckPoll() {
    ckRedraw();
    if (++tries < 40) setTimeout(ckPoll, 750);
  }
  setTimeout(ckPoll, 300);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (location.protocol !== 'file:' && dash.reloadSource && !dash.onData) {
      dash.reloadSource('checkins').then(ckRedraw);
    } else ckRedraw();
  });
})();
