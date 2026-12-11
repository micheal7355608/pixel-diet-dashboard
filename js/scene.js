/*
 * scene.js — the pixel world behind the panels.
 * A tall scene: sky on top, a little house on the ground, then down through soil, a mole's burrow,
 * a crystal cave and lava. Scrolling the page moves the camera down (with parallax), and an explorer
 * on a rope goes down with you. Sky colours follow the local clock (dawn / day / dusk / night).
 * Everything is drawn as SVG <rect>s from code, no image files.
 */
(function () {
  // ---- time of day ----
  function phase() {
    var h = new Date().getHours() + new Date().getMinutes() / 60;
    return h >= 5 && h < 7.5 ? 't-dawn' : h >= 7.5 && h < 17 ? 't-day' : h >= 17 && h < 19.5 ? 't-dusk' : 't-night';
  }
  function apply() {
    var p = (window.PX_FORCE_PHASE) || phase();
    document.querySelectorAll('.px-sky').forEach(function (el) { el.setAttribute('class', 'px-sky ' + p); });
  }
  apply();
  setInterval(apply, 5 * 60 * 1000);

  // ---- stretch the scenery over the whole page area, however tall it gets ----
  function fit() {
    document.querySelectorAll('.px-sky').forEach(function (sky) {
      var px = sky.parentElement, host = px && px.parentElement;
      if (!host) return;
      var a = host.getBoundingClientRect(), b = px.getBoundingClientRect();
      sky.style.top = (a.top - b.top) + 'px';
      sky.style.left = (a.left - b.left) + 'px';
      sky.style.right = (b.right - a.right) + 'px';
      sky.style.bottom = (b.bottom - a.bottom) + 'px';
    });
  }
  fit();
  window.addEventListener('resize', fit);
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(fit);
    document.querySelectorAll('.px-sky').forEach(function (sky) {
      if (sky.parentElement) { ro.observe(sky.parentElement); if (sky.parentElement.parentElement) ro.observe(sky.parentElement.parentElement); }
    });
  }

  // ---- the world ----
  var X0 = -160, X1 = 480, BOT = 780;
  function rng(seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function R(a, x, y, w, h, c) { a.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (c ? ' class="' + c + '"' : '') + '/>'); }
  function g(cls, inner, k) { return '<g' + (cls ? ' class="' + cls + '"' : '') + (k != null ? ' data-k="' + k + '"' : '') + '>' + inner.join('') + '</g>'; }
  // a band of solid colour whose top edge is ragged, so the layers of soil look natural
  function band(a, top, bottom, cls, jag, rnd) {
    for (var x = X0; x < X1; x += 4) { var t = top + Math.round((rnd() - .5) * jag / 2) * 2; R(a, x, t, 4, bottom - t, cls); }
  }
  function ridge(a, caps, peaks, base, low, cap) {
    for (var x = X0; x < X1; x += 4) {
      var cx = x + 2, h = 0;
      peaks.forEach(function (p) { for (var o = -640; o <= 640; o += 640) h = Math.max(h, p[1] - Math.abs(cx - p[0] - o) * p[1] / p[2]); });
      h = Math.floor(h / 2) * 2; if (h <= 0) continue;
      R(a, x, base - h, 4, low - base + h);
      if (cap && h > cap) R(caps, x, base - h, 4, 10);
    }
  }
  function cloud(a, x, y, w) { R(a, x, y, w, 6); R(a, x + (w >> 2), y - 5, w >> 1, 5); R(a, x - 4, y + 6, w + 8, 4); }
  function pine(a, x, y) { R(a, x + 4, y, 2, 2); R(a, x + 2, y + 2, 6, 4); R(a, x, y + 6, 10, 4); R(a, x - 2, y + 10, 14, 4); }

  function build() {
    var rnd = rng(11), o = [];
    // sky bands, reaching far up for tall screens
    var sky = [];
    [['k0', -460, 340], ['k1', -120, 162], ['k2', 42, 26], ['k3', 68, 22], ['k4', 90, 18], ['k5', 108, 60]].forEach(function (b) { R(sky, -400, b[1], 1120, b[2], b[0]); });
    o.push(g('', sky));
    // far things: stars, sun, moon (move slowest)
    var st = [], tw = [];
    for (var i = 0; i < 160; i++) { var s = rnd() < .15 ? 2 : 1; R(i % 5 ? st : tw, Math.floor(X0 + rnd() * (X1 - X0)), Math.floor(-440 + rnd() * 536), s, s); }
    var sun = [], moon = [], lit = [];
    R(sun, 244, 22, 24, 24); R(sun, 240, 26, 32, 16); R(sun, 248, 18, 16, 32); R(sun, 248, 24, 8, 4, 'sunhi');
    R(moon, 246, 22, 20, 20); R(moon, 242, 26, 28, 12); R(moon, 250, 18, 12, 28); R(lit, 250, 26, 4, 4); R(lit, 258, 34, 6, 4); R(lit, 256, 24, 2, 2);
    var ss = []; R(ss, 0, 0, 2, 1); R(ss, -4, -1, 4, 1, 'sst'); R(ss, -9, -2, 5, 1, 'sst2');
    o.push(g('', [g('stars', st.concat([g('tw', tw)])), '<g class="orb" transform="translate(-52 0)">' + g('moon', moon) + g('moonlit', lit) + g('sun', sun) + '</g>', '<g class="shootg" transform="translate(60 -20)">' + g('shoot', ss) + '</g>'], .8));
    // far mountains, then hills (parallax)
    var mf = [], snow = [];
    ridge(mf, snow, [[30, 58, 46], [110, 72, 52], [186, 50, 40], [262, 66, 50], [330 - 640, 52, 40]], 150, 300, 46);
    o.push(g('', [g('mf', mf), g('snow', snow)], .35));
    var cl = [];
    [[24, 30, 36], [128, 54, 28], [196, 20, 22], [280, 62, 30], [60, -60, 30], [230, -110, 40], [120, -200, 26], [300, -260, 34], [20, -330, 28], [170, -400, 36]].forEach(function (c) { for (var k = -1; k <= 2; k++) cloud(cl, c[0] + k * 320, c[1], c[2]); });
    var bd = [];
    [[100, 40], [108, 36], [114, 42], [40, -150], [48, -146]].forEach(function (b) { R(bd, b[0], b[1], 2, 1); R(bd, b[0] + 2, b[1] + 1, 1, 1); R(bd, b[0] + 3, b[1], 2, 1); });
    o.push(g('', [g('clouds', [g('drift', cl)]), g('birds', [g('fly', bd)])], .5));
    var mn = [];
    ridge(mn, [], [[0, 24, 60], [80, 30, 70], [170, 22, 60], [230, 34, 60], [320, 24, 60], [-80, 28, 60], [400, 30, 60]], 162, 300, 0);
    o.push(g('mn', mn, .15));
    // a hot-air balloon that floats up as you scroll down
    var bl = [], bs = [], bb = [];
    R(bl, 66, -34, 20, 4); R(bl, 62, -30, 28, 16); R(bl, 64, -14, 24, 4); R(bl, 68, -10, 16, 4); R(bl, 72, -6, 8, 2);
    R(bs, 70, -34, 4, 26); R(bs, 78, -34, 4, 28);
    R(bb, 72, -4, 1, 6); R(bb, 79, -4, 1, 6); R(bb, 71, 2, 10, 6);
    o.push(g('balloon', ['<g transform="translate(40 50)">', g('bl', bl), g('bs', bs), g('bb', bb), '</g>'], -.35));
    // the ground: trees, house, path, flowers
    var tr = [], tk = [];
    [[14, 140], [26, 144], [150, 142], [276, 138], [292, 144], [-60, 142], [-40, 146], [380, 140], [440, 144]].forEach(function (p) { pine(tr, p[0], p[1]); R(tk, p[0] + 4, p[1] + 14, 2, 4); });
    o.push(g('tree', tr), g('trunk', tk));
    var hw = [];
    R(hw, 200, 140, 28, 18, 'wall');
    hw.push(g('roof', ['<rect x="196" y="136" width="36" height="4"/><rect x="200" y="132" width="28" height="4"/><rect x="204" y="128" width="20" height="4"/><rect x="208" y="124" width="12" height="4"/>']));
    R(hw, 222, 122, 4, 10, 'chim'); R(hw, 204, 146, 6, 12, 'door'); R(hw, 214, 144, 8, 6, 'win'); R(hw, 217, 144, 2, 6, 'frame');
    o.push(g('house', hw));
    o.push('<g class="smoke"><rect class="p1" x="223" y="116" width="3" height="3"/><rect class="p2" x="225" y="110" width="4" height="4"/><rect class="p3" x="222" y="103" width="5" height="5"/></g>');
    // carrot and radish leaves above ground
    var lf = [];
    [100, 122, 136].forEach(function (x) { R(lf, x + 2, 150, 2, 8); R(lf, x, 152, 2, 4); R(lf, x + 4, 151, 2, 5); });
    [168].forEach(function (x) { R(lf, x + 1, 151, 2, 7); R(lf, x + 4, 150, 2, 8); });
    var gr = [];
    R(gr, -400, 158, 1120, 10, 'g1');
    [[20, 154, 60], [130, 155, 60], [250, 155, 50], [-120, 155, 70], [360, 154, 60]].forEach(function (b) { R(gr, b[0], b[1], b[2], 4, 'g1'); });
    R(gr, -400, 168, 1120, 14, 'g2');
    o.push(g('', gr), g('leaf', lf));
    var pa = []; R(pa, 206, 158, 4, 4); R(pa, 202, 162, 6, 6); R(pa, 198, 168, 8, 10);
    o.push(g('path', pa));
    var fl = [];
    [[36, 162], [64, 164], [104, 161], [118, 165], [174, 163], [258, 162], [286, 165], [312, 163], [8, 165], [-30, 162], [350, 164]].forEach(function (p, i) { R(fl, p[0], p[1], 2, 2, 'f' + i % 3); });
    o.push(g('fl', fl));
    var ff = [];
    [[40, 150], [90, 146], [132, 152], [176, 148], [244, 150], [268, 156], [300, 148], [60, 156]].forEach(function (p, i) { R(ff, p[0], p[1], 2, 2, 'b' + i % 3); });
    o.push(g('ff', ff));
    // ---- underground ----
    var u = [];
    band(u, 180, 262, 'u1', 6, rnd);
    band(u, 256, 372, 'u2', 10, rnd);
    band(u, 366, 520, 'u3', 10, rnd);
    band(u, 512, 690, 'u4', 12, rnd);
    band(u, 684, BOT, 'u5', 10, rnd);
    o.push(g('', u));
    // grass roots hanging into the soil, and specks
    var sp = [];
    for (var x = X0; x < X1; x += 4) if (rnd() < .5) R(sp, x, 180, 2, 2 + Math.floor(rnd() * 3) * 2, 'g2');
    for (i = 0; i < 140; i++) R(sp, Math.floor(X0 + rnd() * (X1 - X0)), Math.floor(186 + rnd() * 66), 2, 2, 'u1s');
    for (i = 0; i < 160; i++) R(sp, Math.floor(X0 + rnd() * (X1 - X0)), Math.floor(266 + rnd() * 96), 2, 2, 'u2s');
    for (i = 0; i < 90; i++) { var sx = Math.floor(X0 + rnd() * (X1 - X0)), sy = Math.floor(372 + rnd() * 136); R(sp, sx, sy, 6 + Math.floor(rnd() * 3) * 2, 4, 'u3s'); }
    for (i = 0; i < 120; i++) R(sp, Math.floor(X0 + rnd() * (X1 - X0)), Math.floor(520 + rnd() * 160), 2, 2, 'u4s');
    for (i = 0; i < 40; i++) { var px = Math.floor(X0 + rnd() * (X1 - X0)), py = Math.floor(270 + rnd() * 90); R(sp, px, py, 6, 4, 'peb'); R(sp, px + 1, py - 1, 4, 1, 'peb'); }
    o.push(g('', sp));
    // tree roots
    var rt = [];
    [[18, 0], [30, 1], [154, 0], [280, 1], [296, 0]].forEach(function (p) {
      var x = p[0], y = 180;
      for (var j = 0; j < 9; j++) { R(rt, x, y, 2, 4); y += 4; x += (j % 3 === 2) ? (p[1] ? 2 : -2) : 0; if (j === 3) { R(rt, x - 6, y, 6, 2); R(rt, x - 8, y + 2, 2, 4); } if (j === 6) { R(rt, x + 2, y, 6, 2); R(rt, x + 8, y + 2, 2, 4); } }
    });
    o.push(g('root', rt));
    // carrots, a radish, potatoes
    var ca = [], rd = [], po = [], rl = [];
    [[100, 0], [122, 4], [136, 2]].forEach(function (c) { var x = c[0], y = 158 + c[1]; R(ca, x - 1, y, 8, 8); R(ca, x, y + 8, 6, 8); R(ca, x + 1, y + 16, 4, 8); R(ca, x + 2, y + 24, 2, 6); R(rl, x + 2, y + 30, 1, 4); R(rl, x + 1, y + 5, 2, 1); R(rl, x + 3, y + 13, 2, 1); });
    R(rd, 167, 160, 8, 8); R(rd, 166, 162, 10, 4); R(rd, 169, 168, 4, 2); R(rl, 170, 170, 1, 5); R(rd, 168, 161, 2, 2, 'rdh');
    var pp = [[246, 196], [258, 204], [240, 210], [254, 216]];
    R(rl, 250, 168, 1, 30); R(rl, 244, 198, 6, 1); R(rl, 251, 204, 7, 1); R(rl, 244, 208, 1, 4); R(rl, 252, 210, 1, 6);
    pp.forEach(function (p) { R(po, p[0], p[1], 8, 6); R(po, p[0] + 1, p[1] - 1, 6, 8); R(po, p[0] + 2, p[1] + 1, 1, 1, 'pos'); R(po, p[0] + 5, p[1] + 3, 1, 1, 'pos'); });
    R(lf, 248, 152, 2, 6); R(lf, 251, 150, 2, 8); R(lf, 254, 153, 2, 5);
    o.push(g('rootl', rl), g('carrot', ca), g('radish', rd), g('potato', po));
    // an earthworm
    var wm = [];
    [[56, 226], [60, 224], [64, 224], [68, 226], [72, 228], [76, 228], [80, 226]].forEach(function (p) { R(wm, p[0], p[1], 4, 3); });
    R(wm, 82, 225, 2, 2, 'wmh');
    o.push(g('worm', [g('wig', wm)]));
    // a fossil fish
    var fo = [];
    R(fo, 60, 300, 30, 2); for (var r = 0; r < 6; r++) { R(fo, 64 + r * 4, 294 + (r === 0 || r === 5 ? 2 : 0), 2, r === 0 || r === 5 ? 10 : 14); }
    R(fo, 90, 296, 6, 10); R(fo, 92, 294, 4, 2); R(fo, 92, 306, 4, 2); R(fo, 93, 299, 2, 2, 'u2');
    R(fo, 54, 296, 6, 2); R(fo, 52, 294, 2, 4); R(fo, 54, 302, 6, 2); R(fo, 52, 304, 2, 4);
    o.push(g('fossil', fo));
    // a buried treasure chest
    var ch = [], cg = [], spk = [];
    R(ch, 226, 324, 22, 12); R(ch, 228, 318, 18, 6);
    R(cg, 226, 324, 22, 2); R(cg, 235, 322, 4, 6); R(cg, 226, 330, 2, 6); R(cg, 246, 330, 2, 6);
    R(spk, 250, 314, 2, 2); R(spk, 222, 318, 2, 2); R(spk, 240, 312, 2, 2);
    o.push(g('chest', ch), g('gold', cg), g('spark', spk));
    // the mole's tunnel and burrow, with a sleeping mole
    var tn = [];
    [[176, 182], [178, 190], [180, 198], [182, 206], [182, 214], [180, 222], [176, 230], [172, 238], [170, 246], [170, 254], [172, 262], [176, 270], [178, 278], [178, 286], [176, 294], [172, 302], [168, 310], [166, 318], [166, 326], [168, 334], [170, 342], [170, 350], [168, 358], [166, 366], [164, 374], [162, 382]].forEach(function (p) { R(tn, p[0] - 4, p[1], 10, 10); });
    R(tn, 172, 178, 10, 4);
    o.push(g('tunnel', tn));
    var bw = [];
    R(bw, 120, 392, 84, 40); R(bw, 126, 386, 72, 52); R(bw, 134, 382, 56, 60); R(bw, 144, 380, 36, 64);
    o.push(g('burrow', bw));
    var bed = [], mo = [], bk = [];
    R(bed, 130, 426, 64, 6, 'bedb'); R(bed, 132, 422, 14, 6, 'pillow');
    R(mo, 138, 412, 34, 14); R(mo, 134, 416, 6, 8); R(mo, 142, 408, 22, 6);
    R(bk, 150, 414, 36, 12); R(bk, 154, 412, 30, 2); R(bk, 156, 418, 2, 8, 'bks'); R(bk, 164, 418, 2, 8, 'bks'); R(bk, 172, 418, 2, 8, 'bks'); R(bk, 180, 418, 2, 8, 'bks');
    o.push(g('bed', bed), g('mole', mo), g('blanket', bk));
    var mf2 = []; R(mf2, 131, 418, 4, 3, 'nose'); R(mf2, 140, 414, 4, 1, 'eye'); R(mf2, 136, 422, 4, 2, 'paw');
    o.push(g('', mf2));
    var lt = []; R(lt, 190, 400, 6, 8, 'lamp'); R(lt, 191, 396, 4, 4, 'lampt'); R(lt, 186, 398, 14, 14, 'lampg');
    o.push(g('', lt));
    function Z(a, x, y, s) { R(a, x, y, 3 * s, s); R(a, x + 2 * s, y + s, s, s); R(a, x + s, y + 2 * s, s, s); R(a, x, y + 3 * s, 3 * s, s); }
    var z1 = [], z2 = [], z3 = []; Z(z1, 150, 398, 1); Z(z2, 156, 392, 1); Z(z3, 163, 384, 2);
    o.push(g('zzz', [g('z1', z1), g('z2', z2), g('z3', z3)]));
    // an underground pool
    var wa = [];
    R(wa, 52, 470, 56, 14); R(wa, 56, 484, 48, 4); R(wa, 62, 488, 36, 2);
    var wt = []; R(wt, 58, 472, 10, 1); R(wt, 80, 476, 8, 1); R(wt, 94, 473, 6, 1);
    o.push(g('pool', wa), g('shine', wt));
    var drip = []; R(drip, 78, 452, 2, 3); o.push(g('drip', drip));
    // the crystal cave
    var cv = [];
    R(cv, 40, 560, 240, 60); R(cv, 50, 552, 220, 76); R(cv, 64, 546, 192, 88); R(cv, 84, 542, 152, 96);
    o.push(g('cave', cv));
    var stl = [];
    [[92, 542, 8], [110, 546, 12], [140, 542, 6], [176, 542, 10], [214, 544, 8], [240, 550, 6]].forEach(function (s) { R(stl, s[0], s[1], 6, s[2]); R(stl, s[0] + 2, s[1] + s[2], 2, 4); });
    o.push(g('stal', stl));
    function crystal(a, x, y, h) { R(a, x, y - h, 4, h); R(a, x + 1, y - h - 3, 2, 3); }
    var c1 = [], c2 = [], c3 = [];
    crystal(c1, 70, 618, 14); crystal(c1, 76, 620, 20); crystal(c1, 82, 618, 10);
    crystal(c2, 150, 632, 16); crystal(c2, 156, 634, 26); crystal(c2, 162, 632, 12);
    crystal(c3, 228, 620, 18); crystal(c3, 234, 618, 10); crystal(c3, 222, 618, 8);
    crystal(c2, 20, 590, 12); crystal(c1, 300, 600, 14); crystal(c3, 340, 660, 16); crystal(c1, -40, 650, 14); crystal(c3, 110, 676, 10);
    var cf = []; R(cf, 62, 618, 210, 4); R(cf, 70, 622, 190, 6); R(cf, 90, 628, 140, 6);
    o.push(g('cfloor', cf), g('cr1', c1), g('cr2', c2), g('cr3', c3));
    var ch2 = []; R(ch2, 78, 598, 2, 2); R(ch2, 158, 604, 2, 2); R(ch2, 230, 600, 2, 2); R(ch2, 30, 576, 2, 2); R(ch2, 302, 584, 2, 2);
    o.push(g('glint', ch2));
    // a dinosaur skeleton resting in the rock
    var dn = [];
    R(dn, 196, 470, 10, 8); R(dn, 192, 474, 4, 4); R(dn, 198, 478, 8, 2); R(dn, 199, 472, 2, 2, 'u3');
    R(dn, 206, 476, 4, 2); R(dn, 210, 478, 4, 2); R(dn, 214, 480, 40, 2);
    for (var q = 0; q < 8; q++) R(dn, 218 + q * 4, 482, 2, 10 - Math.abs(q - 3.5) * 1.2 | 0);
    R(dn, 254, 480, 6, 2); R(dn, 260, 482, 6, 2); R(dn, 266, 484, 6, 2); R(dn, 272, 486, 6, 2); R(dn, 278, 488, 4, 2);
    R(dn, 220, 484, 2, 16); R(dn, 218, 500, 6, 2); R(dn, 246, 484, 2, 16); R(dn, 244, 500, 6, 2);
    R(dn, 212, 480, 2, 8); R(dn, 210, 488, 4, 2);
    o.push(g('dino', dn));
    // ore in the rock: gold, iron and a few gems
    var og = [], oi = [], ob = [];
    for (i = 0; i < 26; i++) { var ox = Math.floor(X0 + rnd() * (X1 - X0)), oy = Math.floor(380 + rnd() * 120); R(i % 3 ? oi : og, ox, oy, 2, 2); R(i % 3 ? oi : og, ox + 2, oy + 1, 2, 2); }
    for (i = 0; i < 14; i++) { var gx = Math.floor(X0 + rnd() * (X1 - X0)), gy = Math.floor(530 + rnd() * 140); R(ob, gx, gy, 2, 2); }
    o.push(g('oreg', og), g('orei', oi), g('oreb', ob));
    // glowing mushrooms and hanging bats in the crystal cave, dust drifting down
    var mu = [], mc = [];
    [[110, 618], [190, 620], [252, 616], [124, 620]].forEach(function (m, i) { var big = i % 2 ? 0 : 2; R(mu, m[0] + 2, m[1] - 6, 2, 6); R(mc, m[0] - big / 2, m[1] - 9 - big / 2, 6 + big, 3 + big / 2); R(mc, m[0] + 1, m[1] - 11 - big / 2, 4, 2); });
    o.push(g('mstem', mu), g('mcap', mc));
    var bt = [];
    [[128, 543], [198, 544], [160, 542]].forEach(function (b) { R(bt, b[0], b[1] + 1, 4, 5); R(bt, b[0] - 3, b[1] + 2, 3, 3); R(bt, b[0] + 4, b[1] + 2, 3, 3); R(bt, b[0] + 1, b[1], 2, 1); });
    o.push(g('bat', [g('batw', bt)]));
    var du = [];
    for (i = 0; i < 10; i++) R(du, 60 + Math.floor(rnd() * 200), 550 + Math.floor(rnd() * 40), 1, 1, 'd' + i % 3);
    o.push(g('dust', du));
    // magma at the very bottom
    var vein = [];
    for (i = 0; i < 26; i++) { var vx = Math.floor(X0 + rnd() * (X1 - X0)), vy = Math.floor(696 + rnd() * 30); R(vein, vx, vy, 8 + Math.floor(rnd() * 4) * 2, 2); R(vein, vx + 6, vy + 2, 2, 4); }
    o.push(g('vein', vein));
    var lv = [], lv2 = [];
    for (x = X0; x < X1; x += 4) { var t = 740 + Math.round(Math.sin(x / 14) * 2) * 2; R(lv, x, t, 4, BOT + 20 - t); }
    for (i = 0; i < 30; i++) R(lv2, Math.floor(X0 + rnd() * (X1 - X0)), Math.floor(748 + rnd() * 26), 4, 2);
    var bub = []; [[60, 738], [150, 736], [250, 739], [-60, 737], [360, 738]].forEach(function (p, i) { R(bub, p[0], p[1], 4, 4, 'bu' + i % 3); });
    o.push(g('lava', lv), g('lava2', lv2), g('bub', bub));
    // the winch and the explorer on a rope
    var wn = []; R(wn, 86, 140, 2, 18); R(wn, 96, 140, 2, 18); R(wn, 84, 138, 16, 2); R(wn, 90, 140, 4, 4, 'wheel');
    o.push('<g class="winchg">' + g('winch', wn) + '</g>');
    o.push('<rect class="rope" x="91.5" y="140" width="1" height="1"/>');
    var ex = [], bm = [];
    // headlamp beam: a pixel cone shining down into the dark, widening and fading away from the lamp, with a brighter core
    for (var by = 4; by < 50; by += 2) {
      var bd = by - 4, bcx = 3 + bd * .2, bhw = 1 + bd * .22, bf = 1 - bd / 48;
      var bx0 = Math.round(bcx - bhw), bx1 = Math.round(bcx + bhw), bc0 = Math.round(bcx - bhw * .4), bc1 = Math.round(bcx + bhw * .4);
      bm.push('<rect class="bo" x="' + bx0 + '" y="' + by + '" width="' + Math.max(2, bx1 - bx0) + '" height="2" opacity="' + (.4 * bf).toFixed(2) + '"/>');
      bm.push('<rect class="bc" x="' + bc0 + '" y="' + by + '" width="' + Math.max(1, bc1 - bc0) + '" height="2" opacity="' + (.5 * bf).toFixed(2) + '"/>');
    }
    R(ex, -1, 0, 2, 2, 'skin'); R(ex, -4, 1, 2, 7, 'suit'); R(ex, -4, 1, 2, 2, 'skin');
    R(ex, -3, 3, 6, 2, 'hat'); R(ex, -4, 5, 8, 1, 'hat'); R(ex, 2, 3, 2, 2, 'lamp2');
    R(ex, -3, 6, 6, 4, 'skin'); R(ex, 0, 7, 1, 1, 'eye');
    R(ex, -3, 10, 6, 5, 'suit'); R(ex, -3, 10, 6, 1, 'strap'); R(ex, 3, 10, 1, 4, 'skin');
    R(ex, -3, 15, 2, 3, 'pant'); R(ex, 1, 15, 2, 3, 'pant'); R(ex, -4, 18, 3, 1, 'boot'); R(ex, 1, 18, 3, 1, 'boot');
    // a pickaxe held in his free hand (handle from the hand, head on top), swings when he digs
    var pk = [];
    R(pk, 4, 12, 1, 2, 'pkh'); R(pk, 5, 11, 1, 1, 'pkh'); R(pk, 6, 10, 1, 1, 'pkh'); R(pk, 7, 9, 1, 1, 'pkh');
    R(pk, 6, 7, 2, 1, 'pkm'); R(pk, 7, 8, 2, 1, 'pkm'); R(pk, 8, 9, 2, 1, 'pkm');
    R(pk, 5, 6, 1, 1, 'pkt'); R(pk, 10, 10, 1, 1, 'pkt');
    ex.push(g('pick', pk));
    o.push('<g class="explorer" transform="translate(92 140)">' + g('beam', bm) + g('sway', ex) + '</g>');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">' + o.join('') + '</svg>';
  }

  // camera: fit the surface scene into the header area, then follow the scroll down into the ground
  function view(el, made) {
    var svg = made.svg; if (!svg || !svg.isConnected) return;
    var box = el.getBoundingClientRect(), r = svg.getBoundingClientRect();
    var vw = r.width || 1, vh = r.height || 1;
    var hd = document.querySelector('.px-top');
    var hb = hd ? hd.getBoundingClientRect().bottom - box.top + 6 : vh * 0.4;
    hb = Math.min(Math.max(hb, 120), vh * 0.9);
    var s = Math.max(vw / 640, Math.min(2.5, hb / 120));
    var visW = vw / s, visH = vh / s, x0 = 160 - visW / 2;
    var start = 160 - hb / s, end = Math.max(start, BOT - visH);
    var max = box.height - vh, sc = r.top - box.top;
    var p = max > 1 ? Math.min(1, Math.max(0, sc / max)) : 0;
    var cam = start + (end - start) * p, d = cam - start;
    svg.setAttribute('viewBox', x0.toFixed(2) + ' ' + cam.toFixed(2) + ' ' + visW.toFixed(2) + ' ' + visH.toFixed(2));
    made.layers.forEach(function (L) { L.g.setAttribute('transform', 'translate(0 ' + (d * L.k).toFixed(2) + ')'); });
    var sh = hb / s, low = /t-(dusk|dawn)/.test(el.getAttribute('class') || '');
    // sun/moon: centre of the widest empty strip beside the header, so the title never covers it
    var ox = vw / 2;
    if (hd) {
      var hr = hd.getBoundingClientRect(), lg = hr.left - r.left, rg = r.right - hr.right;
      if (Math.max(lg, rg) > 110) ox = rg >= lg ? vw - rg / 2 : lg / 2;
    }
    if (made.orb) made.orb.setAttribute('transform', 'translate(' + (x0 + ox / s - 256).toFixed(1) + ' ' + (start + sh * (low ? 0.6 : 0.3) - 34).toFixed(1) + ')');
    if (made.shoot) made.shoot.setAttribute('transform', 'translate(' + (x0 + visW * 0.12).toFixed(1) + ' ' + (start + sh * 0.12).toFixed(1) + ')');
    // explorer on the rope: hang it in the strip right of the panels, at the screen edge, so no panel covers it
    var wk = document.querySelector('.px-week'), cr = hd ? hd.getBoundingClientRect().right : r.right - 40;
    if (wk) cr = Math.max(cr, wk.getBoundingClientRect().right);
    var gap = Math.max(0, r.right - cr - 4), ex = r.right - Math.max(10, Math.min(gap / 2, 60));
    var tx = Math.round((x0 + (ex - r.left) / s) * 2) / 2;
    var ey = Math.min(BOT - 62, Math.max(139, cam + visH * 0.42));
    if (made.ex) made.ex.setAttribute('transform', 'translate(' + tx + ' ' + ey.toFixed(2) + ') scale(-1 1)');
    if (made.winch) made.winch.setAttribute('transform', 'translate(' + (tx - 92) + ' 0)');
    if (made.rope) { made.rope.setAttribute('x', tx - .5); made.rope.setAttribute('height', Math.max(1, ey - 139).toFixed(2)); }
    if (made.beam) made.beam.style.opacity = ey > 360 ? '1' : '0';
  }

  dash.draw('sky', {
    mount: function (el) {
      el.innerHTML = build();
      var made = { svg: el.querySelector('svg'), layers: [], raf: 0, ex: el.querySelector('.explorer'), winch: el.querySelector('.winchg'), rope: el.querySelector('.rope'), beam: el.querySelector('.beam'), orb: el.querySelector('.orb'), shoot: el.querySelector('.shootg') };
      el.querySelectorAll('[data-k]').forEach(function (n) { made.layers.push({ g: n, k: +n.getAttribute('data-k') }); });
      made.on = function () { if (!made.raf) made.raf = requestAnimationFrame(function () { made.raf = 0; view(el, made); }); };
      document.addEventListener('scroll', made.on, true);
      window.addEventListener('resize', made.on);
      // the header grows once fonts and data arrive; re-fit the camera when it does
      if (window.ResizeObserver) { made.ro = new ResizeObserver(made.on); var hd = document.querySelector('.px-top'); if (hd) made.ro.observe(hd); made.ro.observe(el); }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(made.on);
      view(el, made);
      return made;
    },
    update: function (el, made) { view(el, made); },
    unmount: function (el, made) {
      document.removeEventListener('scroll', made.on, true);
      window.removeEventListener('resize', made.on);
      if (made.ro) made.ro.disconnect();
      if (made.raf) cancelAnimationFrame(made.raf);
    }
  });
})();
