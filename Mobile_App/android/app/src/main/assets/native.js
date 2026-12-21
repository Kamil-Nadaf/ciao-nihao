/* Runs inside the Android app before the website's own scripts. It gives the live pages what Android's web view lacks:
   lock-screen controls, voices for your own words, saving files, the back button, and "a new version is out".
   The website itself needs no changes and works the same in a browser. */
(function () {
'use strict';
const N = window.HSKNative;
if (!N || window.__cn || window.top !== window) return;
const call = (k, ...a) => { try { return N[k](...a) } catch (e) { return null } };
const text = b => (b.textContent || '').trim();
const media = () => [...document.querySelectorAll('audio')].find(a => a.src && a.currentTime > 0) || document.querySelector('audio');

/* ---------- lock screen, notification and earphone buttons (used by Listen) ---------- */
const acts = {};
let md = null, st = 'none', timer = 0;
if (!window.MediaMetadata) window.MediaMetadata = function (o) { Object.assign(this, o) };
function sendMedia() {
  timer = 0;
  if (!md) return;
  const a = media(), d = a && isFinite(a.duration) ? a.duration : 0;
  call('media', JSON.stringify({ title: md.title || '', artist: md.artist || '', album: md.album || '', playing: st === 'playing',
    pos: a ? Math.round(a.currentTime * 1000) : 0, dur: Math.round(d * 1000), rate: a ? a.playbackRate : 1 }));
}
const later = () => { if (!timer) timer = setTimeout(sendMedia, 0) };
const session = {
  get metadata() { return md }, set metadata(v) { md = v; later() },
  get playbackState() { return st }, set playbackState(v) { st = v; later() },
  setActionHandler(k, f) { if (f) acts[k] = f; else delete acts[k] },
  setPositionState() { later() }
};
try { Object.defineProperty(navigator, 'mediaSession', { configurable: true, get: () => session }) } catch (e) {}

/* ---------- the phone's own voices, for words without a recording ---------- */
let voices = [];
const synth = {
  onvoiceschanged: null, speaking: false, pending: false, paused: false,
  getVoices: () => voices, addEventListener() {}, removeEventListener() {}, pause() {}, resume() {},
  speak(u) { call('say', String(u.text), u.lang || (u.voice && u.voice.lang) || '', +u.rate || 1) },
  cancel() { call('hush') }
};
if (!('speechSynthesis' in window)) {
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.lang = ''; this.voice = null; this.rate = 1 };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
}
function loadVoices() {
  try { voices = JSON.parse(call('voices') || '[]').map(l => ({ lang: l, name: 'Android ' + l, voiceURI: l, localService: true, default: false })) } catch (e) { voices = [] }
  if (typeof synth.onvoiceschanged === 'function') synth.onvoiceschanged();
}
loadVoices();

/* ---------- copying and saving ---------- */
try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { call('copy', String(t)); return Promise.resolve() } } }) } catch (e) {}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[download]');
  if (!a || !/^(blob|data):/.test(a.href)) return;
  e.preventDefault();
  save(a.href, a.download || 'file');
}, true);
async function save(url, name) {
  try {
    const b = await (await fetch(url)).blob(), STEP = 393216;            /* a multiple of 3, so the pieces join cleanly */
    if (!call('fileStart', name, b.type || 'application/octet-stream')) throw 0;
    for (let i = 0; i < b.size; i += STEP) {
      const s = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b.slice(i, i + STEP)) });
      if (!call('filePart', s.slice(s.indexOf(',') + 1))) throw 0;
    }
    call('fileEnd', true);
  } catch (e) { call('fileEnd', false) }
}

/* ---------- colours of the phone's bars follow the page ---------- */
let lastBg = '';
function bars() {
  if (!document.body) return;
  const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || [];
  if (m.length < 3 || m[3] === '0') return;
  const c = '#' + m.slice(0, 3).map(x => (+x | 0).toString(16).padStart(2, '0')).join('');
  if (c !== lastBg) { lastBg = c; call('bars', c) }
}

/* ---------- back button: close the panel, leave the screen, then go to Today; at Today the app steps aside ---------- */
const layer = () => { const l = document.querySelector('#layer'); return l && l.innerHTML ? l : null };
const homeTab = () => document.querySelector('#tabs [data-v="home"]');
const atHome = () => { const h = homeTab(); return !!h && h.getAttribute('aria-current') === 'page' && !backButton() };
const backButton = () => document.querySelector('.topline [data-act="stop"]') || [...document.querySelectorAll('.top button')].find(b => text(b).startsWith('←'));
function back() {
  const l = layer();
  if (l) { const s = l.querySelector('.scrim') || l.firstElementChild; if (s) s.click(); if (!layer()) return true }
  const b = backButton();
  if (b) { b.click(); return true }
  const h = homeTab();
  if (h && !atHome()) { h.click(); return true }
  return false;
}

/* ---------- keeping up to date ----------
   Opening the app always asks the website for the newest pages. This part is for an app left open in the background:
   it compares the page's date with the website's, reloads by itself on the Today screen, and otherwise shows a button. */
const page = location.origin + location.pathname;
let checked = 0;
const playing = () => [...document.querySelectorAll('audio')].some(a => !a.paused && !a.ended);
async function check(force) {
  if (!force && Date.now() - checked < 300000) return;
  checked = Date.now();
  try {
    const r = await fetch(page, { method: 'HEAD', cache: 'no-store' }), lm = r.headers.get('last-modified');
    if (!r.ok || !lm || Date.parse(lm) <= Date.parse(document.lastModified) + 1000) return;
    if (atHome() && !layer() && !playing() && sessionStorage.getItem('cn.tried') !== lm) { sessionStorage.setItem('cn.tried', lm); location.reload(); return }
    offer();
  } catch (e) { checked = 0 }
}
function offer() {
  if (document.getElementById('cn-new')) return;
  const b = document.createElement('button');
  b.id = 'cn-new'; b.textContent = 'New version ready · Update';
  b.style.cssText = 'position:fixed;top:10px;left:50%;white-space:nowrap;transform:translateX(-50%);z-index:9999;border:0;border-radius:22px;min-height:44px;padding:10px 20px;background:#0F6E7A;color:#fff;font:600 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.3)';
  b.onclick = () => location.reload();
  document.body.appendChild(b);
}

/* ---------- offline: on the first visit, store the page and its files so the next start works without internet ---------- */
/* the Chinese app's worker also covers /languages/, so check that the worker in charge is this page's own */
const mine = () => { const c = navigator.serviceWorker.controller; return !!c && new URL('.', c.scriptURL).href === new URL('.', location.href).href };
const first = 'serviceWorker' in navigator && !mine();      // asked now: the site takes control while loading
async function keepOffline() {
  if (!first) return;
  await navigator.serviceWorker.ready;
  for (let i = 0; i < 40 && !mine(); i++) await new Promise(r => setTimeout(r, 250));
  if (!mine()) return;
  const files = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && !u.includes('/audio/'));
  for (const u of new Set([page, page + 'index.html', ...files])) { try { await (await fetch(u)).arrayBuffer() } catch (e) {} }
}

window.__cn = {
  back, voices: loadVoices,
  resume() { bars(); check() },
  media(k, sec) { const f = acts[k]; if (f) f({ action: k, seekTime: sec }); else { const a = media(); if (a) { if (k === 'pause') a.pause(); else if (k === 'play') a.play() } } }
};
addEventListener('DOMContentLoaded', () => {
  bars();
  new MutationObserver(() => requestAnimationFrame(bars)).observe(document.documentElement, { attributes: true });
});
addEventListener('load', () => { bars(); keepOffline(); setTimeout(() => check(true), 4000) });
addEventListener('online', () => check(true));
})();
