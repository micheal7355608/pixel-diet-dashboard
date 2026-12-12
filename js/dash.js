/*
 * dash.js — a tiny runtime for the dashboard (no build step, no framework).
 *
 * The page's draw code only talks to two functions:
 *
 *   dash.data(name)        -> { status: 'loading' | 'ok' | 'error', data: [rows], error? }
 *                             rows are plain objects with string values, straight from the CSV.
 *   dash.draw(name, fn)    -> registers a renderer for every element with data-draw="name"
 *                             and draws them now. fn is either
 *                               (el) => { ... }                       redrawn from scratch each time, or
 *                               { mount(el) -> state, update(el, state), unmount(el, state) }
 *   dash.draw(name)        -> redraws that renderer.
 *   dash.redraw()          -> redraws everything (also runs after data loads and on resize).
 *
 * Data sources are listed in window.DASH_SOURCES (see js/config.js), e.g.
 *   { daily: 'data/daily.csv', meals: 'data/meals.csv' }
 */
(function () {
  'use strict';
  var SOURCES = window.DASH_SOURCES || { daily: 'data/daily.csv', meals: 'data/meals.csv' };
  var store = {};
  var renderers = {};
  var mounted = new Map(); // element -> { name, state }

  Object.keys(SOURCES).forEach(function (k) { store[k] = { status: 'loading', data: [] }; });

  function elementsFor(name) {
    return Array.prototype.filter.call(document.querySelectorAll('[data-draw]'), function (el) {
      return el.getAttribute('data-draw') === name;
    });
  }

  // call unmount for elements that left the page
  function prune() {
    mounted.forEach(function (m, el) {
      if (el.isConnected) return;
      var r = renderers[m.name];
      if (r && typeof r === 'object' && r.unmount) { try { r.unmount(el, m.state); } catch (e) { console.error(e); } }
      mounted.delete(el);
    });
  }

  function run(name, el) {
    var r = renderers[name];
    if (!r || el.closest('.px-page[hidden]')) return;
    try {
      if (typeof r === 'function') { r(el); return; }
      var m = mounted.get(el);
      if (!m) {
        mounted.set(el, { name: name, state: r.mount ? r.mount(el) : undefined });
      } else if (r.update) {
        r.update(el, m.state);
      }
    } catch (e) {
      console.error('[dash] draw "' + name + '" failed:', e);
    }
  }

  function drawName(name) { elementsFor(name).forEach(function (el) { run(name, el); }); }

  var dash = {
    draw: function (name, fn) {
      if (fn) renderers[name] = fn;
      drawName(name);
    },
    data: function (name) {
      return store[name] || { status: 'error', error: 'unknown source "' + name + '"', data: [] };
    },
    redraw: function () {
      prune();
      Object.keys(renderers).forEach(drawName);
    },
    reloadSource: function (name) {
      if (!SOURCES[name]) return Promise.resolve();
      return load(name);
    },
    sources: SOURCES
  };
  window.dash = dash;

  function showLoadError(failed) {
    if (document.querySelector('.px-err')) return;
    var box = document.createElement('div');
    box.className = 'px-err';
    box.setAttribute('role', 'alert');
    var local = location.protocol === 'file:';
    box.innerHTML = local
      ? '数据没加载出来：浏览器不允许直接双击打开的网页读取 CSV。请在项目文件夹里运行 <code>python3 -m http.server 8000</code>，再打开 <code>http://localhost:8000</code>。'
      : '数据没加载出来：' + failed.map(function (f) { return f.replace(/[<>&]/g, ''); }).join('、') + '。请检查 data/ 文件夹里的 CSV。';
    var host = document.querySelector('.px') || document.body;
    host.insertBefore(box, host.firstChild.nextSibling);
  }

  function load(source) {
    var names = source ? [source] : Object.keys(SOURCES);
    var bust = 'v=' + Date.now(); // CSV changes show up right away, even behind a cache
    return Promise.all(names.map(function (k) {
      var url = SOURCES[k] + (SOURCES[k].indexOf('?') < 0 ? '?' : '&') + bust;
      return d3.csv(url, { cache: 'no-store' }).then(function (rows) {
        store[k] = { status: 'ok', data: rows.map(function (r) { return Object.assign({}, r); }) };
      }, function (err) {
        if (store[k].status !== 'ok') store[k] = { status: 'error', error: String(err && err.message || err), data: [] };
        return k;
      });
    })).then(function (res) {
      if (source) return;
      var optional = window.DASH_OPTIONAL || [];
      var failed = res.filter(function (k) { return k && optional.indexOf(k) < 0; });
      if (failed.length) showLoadError(failed);
      dash.redraw();
    });
  }

  var t = 0, width = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(dash.redraw, 120);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { load(); });
  else load();
})();
