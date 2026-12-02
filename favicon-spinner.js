/*!
 * favicon-spinner.js
 * Favicon rotativo sem dependências.
 * API: FaviconSpin.start/stop/toggle/setImage/setSpeed
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.FaviconSpin = factory(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (global) {
  'use strict';
  var DEFAULTS = { image: null, size: 64, speed: 1.8, fps: 30, circular: true, zoom: 1.06, crossOrigin: null, fallbackGif: null, autoStart: false };
  var EVENTS = { spin: 'favicon:spin', stop: 'favicon:stop', toggle: 'favicon:toggle' };
  var state = { cfg: null, canvas: null, ctx: null, img: null, imgUrl: null, link: null, angle: 0, raf: 0, last: 0, acc: 0, spinning: false, tainted: false, warned: false, bound: [], paints: 0, paintTimes: [] };
  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i] || {};
      for (var key in src) if (Object.prototype.hasOwnProperty.call(src, key)) target[key] = src[key];
    }
    return target;
  }
  function readDataAttributes() {
    var script = document.currentScript;
    if (!script || !script.dataset) return {};
    var d = script.dataset, out = {};
    if (d.image) out.image = d.image;
    if (d.size) out.size = parseInt(d.size, 10);
    if (d.speed) out.speed = parseFloat(d.speed);
    if (d.fps) out.fps = parseInt(d.fps, 10);
    if (d.zoom) out.zoom = parseFloat(d.zoom);
    if (d.circular != null) out.circular = d.circular !== 'false';
    if (d.crossOrigin) out.crossOrigin = d.crossOrigin;
    if (d.fallbackGif) out.fallbackGif = d.fallbackGif;
    if (d.autoStart != null) out.autoStart = d.autoStart !== 'false';
    return out;
  }
  function getIconLink() {
    var link = document.querySelector('link[rel~="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon'; link.type = 'image/png';
      (document.head || document.documentElement).appendChild(link);
    }
    return link;
  }
  function loadImage(url, crossOrigin) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      if (crossOrigin) img.crossOrigin = crossOrigin;
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('FaviconSpin: falha ao carregar a imagem "' + url + '"')); };
      img.src = url;
    });
  }
  function draw(angle) {
    var cfg = state.cfg, ctx = state.ctx, img = state.img, size = cfg.size, cx = size / 2, cy = size / 2;
    ctx.clearRect(0, 0, size, size); ctx.save();
    if (cfg.circular) { ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.clip(); }
    ctx.translate(cx, cy); ctx.rotate(angle);
    var side = size * cfg.zoom;
    ctx.drawImage(img, -side / 2, -side / 2, side, side);
    ctx.restore();
  }
  function paintFavicon() {
    if (state.tainted) return false;
    try {
      state.link.href = state.canvas.toDataURL('image/png'); state.paints++;
      var now = global.performance && global.performance.now ? global.performance.now() : Date.now();
      state.paintTimes.push(now);
      while (state.paintTimes.length && now - state.paintTimes[0] > 1000) state.paintTimes.shift();
      return true;
    } catch (err) {
      state.tainted = true;
      if (!state.warned) { state.warned = true; console.warn('[FaviconSpin] Canvas bloqueado por CORS.', err); }
      if (state.cfg.fallbackGif) state.link.href = state.cfg.fallbackGif;
      else stop();
      return false;
    }
  }
  function loop(ts) {
    if (!state.spinning) { state.raf = 0; return; }
    if (!state.last) state.last = ts;
    var dt = (ts - state.last) / 1000; state.last = ts;
    if (dt > 0.25) dt = 0.25;
    state.angle = (state.angle + state.cfg.speed * dt) % (Math.PI * 2);
    draw(state.angle); state.acc += dt;
    var interval = 1 / Math.max(1, state.cfg.fps);
    if (state.acc >= interval) { state.acc = 0; paintFavicon(); }
    state.raf = requestAnimationFrame(loop);
  }
  function configure(options) {
    var cfg = state.cfg ? assign({}, state.cfg) : assign({}, DEFAULTS);
    assign(cfg, options || {}); state.cfg = cfg; state.link = getIconLink();
    if (!state.canvas || state.canvas.width !== cfg.size) {
      state.canvas = document.createElement('canvas'); state.canvas.width = cfg.size; state.canvas.height = cfg.size;
    }
    state.ctx = state.canvas.getContext('2d');
    return cfg;
  }
  function ensureImage() {
    var cfg = state.cfg;
    if (!cfg.image) return Promise.reject(new Error('FaviconSpin: informe a opção image.'));
    if (state.img && state.imgUrl === cfg.image) return Promise.resolve(state.img);
    return loadImage(cfg.image, cfg.crossOrigin).then(function (img) {
      state.img = img; state.imgUrl = cfg.image; state.tainted = false; draw(state.angle); paintFavicon(); return img;
    });
  }
  function start(options) {
    if (options) configure(options);
    if (!state.cfg) configure({});
    return ensureImage().then(function () {
      if (!state.spinning) { state.spinning = true; state.last = 0; if (!state.raf) state.raf = requestAnimationFrame(loop); }
      return api;
    }).catch(function (err) { console.error('[FaviconSpin]', err); throw err; });
  }
  function stop() {
    state.spinning = false;
    if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; }
    state.angle = 0; state.last = 0;
    if (state.img) { draw(0); paintFavicon(); }
    return api;
  }
  function toggle() { return state.spinning ? (stop(), Promise.resolve(api)) : start(); }
  function setImage(url) { configure({ image: url }); return ensureImage(); }
  function setSpeed(value) { if (state.cfg) state.cfg.speed = value; return api; }
  function getStats() {
    var now = global.performance && global.performance.now ? global.performance.now() : Date.now();
    while (state.paintTimes.length && now - state.paintTimes[0] > 1000) state.paintTimes.shift();
    return { fps: state.paintTimes.length, paints: state.paints, angle: state.angle, spinning: !!state.spinning, tainted: !!state.tainted };
  }
  function getCanvas() { return state.canvas; }
  function getAngle() { return state.angle; }
  function isSpinning() { return !!state.spinning; }
  function bindEvents() {
    unbindEvents();
    var onSpin = function (e) { start((e && e.detail && e.detail.options) || {}); };
    var onStop = function () { stop(); };
    var onToggle = function () { toggle(); };
    global.addEventListener(EVENTS.spin, onSpin);
    global.addEventListener(EVENTS.stop, onStop);
    global.addEventListener(EVENTS.toggle, onToggle);
    state.bound = [[EVENTS.spin, onSpin], [EVENTS.stop, onStop], [EVENTS.toggle, onToggle]];
  }
  function unbindEvents() {
    for (var i = 0; i < state.bound.length; i++) global.removeEventListener(state.bound[i][0], state.bound[i][1]);
    state.bound = [];
  }
  var api = { EVENTS: EVENTS, DEFAULTS: DEFAULTS, configure: configure, start: start, stop: stop, toggle: toggle, spin: start, setImage: setImage, setSpeed: setSpeed, isSpinning: isSpinning, getCanvas: getCanvas, getAngle: getAngle, getStats: getStats, events: EVENTS };
  var initial = readDataAttributes(); configure(initial); bindEvents();
  if (initial.autoStart) {
    if (document.readyState === 'complete') start();
    else global.addEventListener('DOMContentLoaded', function () { start(); });
  } else if (initial.image) ensureImage().catch(function () {});
  return api;
});
