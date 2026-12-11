/* ============================================================
   Christmas Magical Experience — script.js (Vanilla JavaScript)
   Struktur:
     1. Config & helper         7. Pages (state halaman) & Journey
     2. Snow (canvas)           8. Intro (halaman 1)
     3. FX / konfeti            9. Greeting (halaman 2) + Wishes
     4. Music (satu instance)  10. Frames (canvas) & Filters
     5. Scenery builders       11. Booth (halaman 3)
     6. Toast                  12. Init
   ============================================================ */
'use strict';

(() => {

/* ------------------------------------------------------------
   1. CONFIG & HELPER
   ------------------------------------------------------------ */
const CONFIG = {
  // Letakkan file musik legal Anda di sini. Jika tidak ditemukan,
  // website otomatis memakai melodi Natal (domain publik) buatan Web Audio.
  musicSrc: 'assets/christmas-music.mp3',
  defaultVolume: 0.6,
  downloadName: 'Christmas-Moment.png'
};

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => Math.random() * (b - a) + a;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* abaikan */ } }
};

/** Mengubah warna hex (#rrggbb) menjadi lebih terang (amt>0) atau gelap (amt<0). */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt > 0 ? 255 : 0, a = Math.abs(amt);
  r = Math.round(r + (t - r) * a); g = Math.round(g + (t - g) * a); b = Math.round(b + (t - b) * a);
  return `rgb(${r},${g},${b})`;
}

/** Path bintang 5 sudut (untuk SVG). */
function starPath(cx, cy, R, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r : R, a = -Math.PI / 2 + i * Math.PI / 5;
    d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rad).toFixed(1) + ' ' + (cy + Math.sin(a) * rad).toFixed(1);
  }
  return d + 'Z';
}

/* ------------------------------------------------------------
   6. TOAST (dideklarasikan awal karena dipakai banyak modul)
   ------------------------------------------------------------ */
const Toast = (() => {
  const el = $('#toast'); let t;
  return {
    show(msg, ms = 3400) {
      el.textContent = msg; el.classList.add('show');
      clearTimeout(t); t = setTimeout(() => el.classList.remove('show'), ms);
    }
  };
})();

/* ------------------------------------------------------------
   2. SNOW — canvas, berjalan terus di semua halaman
   ------------------------------------------------------------ */
const Snow = (() => {
  const cv = $('#snow'), ctx = cv.getContext('2d');
  let w, h, dpr, flakes = [], active = 0, target = 0, rate = 0, running = false, last = 0, t = 0;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const max = Math.round(clamp(w * h / 7000, 90, 260) * (reduceMotion ? 0.5 : 1));
    if (flakes.length !== max) {
      flakes = Array.from({ length: max }, () => {
        const r = Math.pow(Math.random(), 2) * 2.6 + 0.8;          // lebih banyak yang kecil
        return {
          x: rand(0, w), y: rand(-h, 0), r,
          vy: 18 + r * 16 + rand(0, 12),                          // besar = lebih cepat (dekat)
          sway: rand(0.4, 1.4), phase: rand(0, 6.28), amp: rand(6, 18),
          a: clamp(0.35 + r * 0.2, 0.35, 0.95)
        };
      });
      if (target) target = max;
    }
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now; t += dt;
    active = Math.min(target, active + rate * dt);
    ctx.clearRect(0, 0, w, h);
    const wind = Math.sin(t * 0.15) * 14 + Math.sin(t * 0.41) * 6;
    ctx.fillStyle = '#fff';
    const n = Math.floor(active);
    for (let i = 0; i < n; i++) {
      const f = flakes[i];
      f.y += f.vy * dt;
      f.x += (wind * (f.r / 3) + Math.sin(t * f.sway + f.phase) * f.amp) * dt;
      if (f.y > h + 8) { f.y = -8; f.x = rand(0, w); }
      if (f.x > w + 8) f.x = -8; else if (f.x < -8) f.x = w + 8;
      ctx.globalAlpha = f.a;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  return {
    init() { resize(); addEventListener('resize', resize); },
    /** Mulai menurunkan salju secara bertahap selama `rampSec` detik. */
    start(rampSec = 7) {
      target = flakes.length; rate = target / rampSec;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    }
  };
})();

/* ------------------------------------------------------------
   3. FX — konfeti
   ------------------------------------------------------------ */
const FX = (() => {
  const cv = $('#fx'), ctx = cv.getContext('2d');
  const COLORS = ['#e63946', '#ffd166', '#06d6a0', '#ffffff', '#f4d36b', '#c1121f', '#2a9d8f', '#9bd1ff'];
  let w, h, dpr, parts = [], raf = 0;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2); w = innerWidth; h = innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function loop() {
    ctx.clearRect(0, 0, w, h);
    parts = parts.filter(p => p.life < p.max && p.y < h + 30);
    for (const p of parts) {
      p.vy += 0.28; p.vx *= 0.992; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life++;
      ctx.globalAlpha = p.life > p.max * 0.7 ? Math.max(0, 1 - (p.life - p.max * 0.7) / (p.max * 0.3)) : 1;
      ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      if (p.shape === 'rect') ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
      else { ctx.beginPath(); ctx.arc(0, 0, p.r * 0.6, 0, 6.2832); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (parts.length) raf = requestAnimationFrame(loop); else { raf = 0; ctx.clearRect(0, 0, w, h); }
  }
  function burst(x, y, n = 90) {
    if (reduceMotion) n = Math.round(n / 3);
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), sp = rand(5, 13);
      parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rand(3, 7), rot: rand(0, 6.28), vr: rand(-0.3, 0.3),
        c: COLORS[(Math.random() * COLORS.length) | 0], shape: Math.random() < 0.6 ? 'rect' : 'circ', life: 0, max: rand(110, 190)
      });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  return {
    init() { resize(); addEventListener('resize', resize); },
    burst,
    burstAt(el, n) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, n); },
    rain(n = 70) { for (let i = 0; i < 5; i++) setTimeout(() => burst(rand(w * 0.2, w * 0.8), h * 0.35, n / 5), i * 140); }
  };
})();

/* ------------------------------------------------------------
   4. MUSIC — satu instance global, tidak pernah dibuat ulang
      sehingga musik tidak restart saat pindah halaman.
      Mode "file": HTML Audio (assets/christmas-music.mp3)
      Mode "synth": fallback melodi domain publik via Web Audio
   ------------------------------------------------------------ */
const Music = (() => {
  const el = new Audio(); el.loop = true; el.preload = 'auto';
  const muteBtn = $('#muteBtn'), slider = $('#volume'), box = $('#music');
  const NOTE = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, 'F#4': 369.99, G4: 392, A4: 440, B4: 493.88, C5: 523.25 };
  const SONGS = [
    { bpm: 96, notes: [ // Jingle Bells (J. Pierpont, 1857 — domain publik)
      ['E4',1],['E4',1],['E4',2],['E4',1],['E4',1],['E4',2],['E4',1],['G4',1],['C4',1.5],['D4',.5],['E4',4],
      ['F4',1],['F4',1],['F4',1.5],['F4',.5],['F4',1],['E4',1],['E4',1],['E4',.5],['E4',.5],
      ['E4',1],['D4',1],['D4',1],['E4',1],['D4',2],['G4',2],['R',3] ] },
    { bpm: 104, notes: [ // We Wish You a Merry Christmas (tradisional)
      ['D4',1],['G4',1],['G4',.5],['A4',.5],['G4',.5],['F#4',.5],['E4',1],['E4',1],['E4',1],
      ['A4',1],['A4',.5],['B4',.5],['A4',.5],['G4',.5],['F#4',1],['D4',1],['D4',1],
      ['B4',1],['B4',.5],['C5',.5],['B4',.5],['A4',.5],['G4',1],['E4',1],['D4',.5],['D4',.5],
      ['E4',1],['A4',1],['F#4',1],['G4',2],['R',4] ] }
  ];

  let mode = 'synth', ctx = null, master = null, timer = 0, raf = 0;
  let level = 0, started = false, startPromise = null;
  let muted = store.get('xmas-muted', false);
  let volume = clamp(store.get('xmas-vol', CONFIG.defaultVolume), 0, 1);
  let songIdx = 0, noteIdx = 0, nextT = 0;

  /** Cek apakah file musik tersedia. */
  const ready = new Promise(res => {
    let done = false;
    const fin = v => { if (done) return; done = true; clearTimeout(to); el.removeEventListener('canplay', ok); el.removeEventListener('error', bad); mode = v; res(v); };
    const ok = () => fin('file'), bad = () => fin('synth');
    const to = setTimeout(() => fin(el.readyState >= 2 ? 'file' : 'synth'), 3500);
    el.addEventListener('canplay', ok); el.addEventListener('error', bad);
    el.src = CONFIG.musicSrc; el.load();
  });

  const target = () => (muted ? 0 : volume);

  function apply() {
    if (mode === 'file') el.volume = clamp(level, 0, 1);
    else if (master) master.gain.value = clamp(level, 0, 1) * 0.7;
  }
  function fadeTo(to, ms) {
    cancelAnimationFrame(raf);
    const from = level, t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      level = from + (to - from) * k; apply();
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  /* --- Synth: nada kotak musik + gema lembut --- */
  function ensureCtx() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const bus = ctx.createGain(), delay = ctx.createDelay(), fb = ctx.createGain(), wet = ctx.createGain();
    delay.delayTime.value = 0.33; fb.gain.value = 0.36; wet.gain.value = 0.32;
    bus.connect(master); bus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    master.connect(ctx.destination);
    ctx._bus = bus;
  }
  function pluck(freq, t, dur) {
    const bus = ctx._bus;
    [[freq, 'triangle', 0.22], [freq * 2, 'sine', 0.07], [freq / 2, 'sine', 0.1]].forEach(([f, type, g]) => {
      const o = ctx.createOscillator(), v = ctx.createGain();
      o.type = type; o.frequency.value = f;
      v.gain.setValueAtTime(0.0001, t);
      v.gain.exponentialRampToValueAtTime(g, t + 0.012);
      v.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.9, dur * 1.6));
      o.connect(v); v.connect(bus); o.start(t); o.stop(t + Math.max(1, dur * 1.7) + 0.1);
    });
  }
  function startSynth() {
    if (timer) return;
    nextT = ctx.currentTime + 0.25; songIdx = 0; noteIdx = 0;
    timer = setInterval(() => {
      while (nextT < ctx.currentTime + 2.5) {
        const s = SONGS[songIdx], [n, b] = s.notes[noteIdx], spb = 60 / s.bpm;
        if (n !== 'R') pluck(NOTE[n], nextT, b * spb);
        nextT += b * spb; noteIdx++;
        if (noteIdx >= s.notes.length) { noteIdx = 0; songIdx = (songIdx + 1) % SONGS.length; }
      }
    }, 250);
  }

  async function doStart() {
    await ready;
    try {
      if (mode === 'file') { level = 0; apply(); await el.play(); }
      else {
        ensureCtx(); await ctx.resume();
        if (ctx.state !== 'running') return false;
        level = 0; apply(); startSynth();
      }
    } catch { return false; }
    started = true; fadeTo(target(), 5000); updateUI();
    return true;
  }
  function start() {
    if (started) return Promise.resolve(true);
    if (!startPromise) startPromise = doStart().then(r => { startPromise = null; return r; });
    return startPromise;
  }

  /** Jika autoplay diblokir browser, mulai pada interaksi pertama pengguna. */
  function armGesture(cb) {
    const evs = ['click', 'touchend', 'keydown'];
    const handler = async () => {
      if (await start()) { evs.forEach(e => removeEventListener(e, handler)); cb && cb(); }
    };
    evs.forEach(e => addEventListener(e, handler));
  }

  function updateUI() {
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute('aria-label', muted ? 'Nyalakan musik' : 'Matikan musik');
    slider.value = String(Math.round((muted ? 0 : volume) * 100));
  }
  function toggleMute() {
    muted = !muted;
    if (!muted && volume < 0.05) volume = CONFIG.defaultVolume;
    store.set('xmas-muted', muted); store.set('xmas-vol', volume);
    fadeTo(target(), 500); updateUI();
    if (!started) start();
  }
  function setVolume(v) {
    volume = clamp(v, 0, 1);
    if (volume > 0 && muted) { muted = false; store.set('xmas-muted', false); }
    store.set('xmas-vol', volume);
    fadeTo(target(), 120); updateUI();
  }

  return {
    init() {
      updateUI();
      muteBtn.addEventListener('click', toggleMute);
      slider.addEventListener('input', () => setVolume(slider.value / 100));
    },
    start, armGesture,
    showControls() { box.classList.add('show'); },
    get started() { return started; }
  };
})();

/* ------------------------------------------------------------
   5. SCENERY BUILDERS (bintang, pohon, lampu, rusa)
   ------------------------------------------------------------ */
const LIGHT_COLORS = ['#ff4d4d', '#ffd23f', '#4dd2ff', '#ff7ad9', '#7dff6b'];
const ORN_COLORS = ['#c1121f', '#d4af37', '#b8c2d6', '#2a6fdb', '#9b1d6f'];

function makeStars(container, n) {
  const f = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.style.cssText = `left:${rand(0, 100)}%;top:${rand(0, 78)}%;--s:${rand(1, 2.6).toFixed(1)}px;--d:${rand(2, 6).toFixed(1)}s;--o:${rand(0.35, 1).toFixed(2)};animation-delay:${rand(0, 6).toFixed(1)}s`;
    f.appendChild(s);
  }
  container.appendChild(f);
}

/** Menghasilkan isi SVG pohon Natal. `id` unik agar gradient tidak bentrok. */
function treeMarkup(id, density = 1) {
  const tiers = [[70, 200, 92], [132, 300, 126], [200, 402, 160], [270, 492, 190]];
  let s = '<defs>';
  s += `<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a8f56"/><stop offset="1" stop-color="#0c4028"/></linearGradient>`;
  s += `<linearGradient id="${id}t" x1="0" x2="1"><stop offset="0" stop-color="#4a2a14"/><stop offset=".5" stop-color="#7a4a24"/><stop offset="1" stop-color="#3a1f0e"/></linearGradient>`;
  s += `<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".5" stop-color="#ffd24a"/><stop offset="1" stop-color="#c88a10"/></linearGradient>`;
  s += `<radialGradient id="${id}sg"><stop offset="0" stop-color="#fff2a8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd24a" stop-opacity=".4"/><stop offset="1" stop-color="#ffd24a" stop-opacity="0"/></radialGradient>`;
  LIGHT_COLORS.forEach((c, i) => {
    s += `<radialGradient id="${id}h${i}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".4" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  });
  ORN_COLORS.forEach((c, i) => {
    s += `<radialGradient id="${id}o${i}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${shade(c, 0.65)}"/><stop offset=".4" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.45)}"/></radialGradient>`;
  });
  s += '</defs>';

  s += `<rect x="176" y="486" width="48" height="58" rx="4" fill="url(#${id}t)"/>`;
  tiers.forEach(([ay, by, hw]) => {
    s += `<path d="M200 ${ay} L${200 + hw} ${by} Q200 ${by + 22} ${200 - hw} ${by} Z" fill="url(#${id}g)" stroke="#0a2d1c" stroke-width="2" stroke-linejoin="round"/>`;
    s += `<path d="M200 ${ay + 8} L${200 + hw * 0.55} ${by - 18} Q${200 + hw * 0.15} ${by - 6} 200 ${by - 4} Z" fill="rgba(255,255,255,.07)"/>`;
  });
  tiers.forEach(([ay, by, hw]) => {
    const y = ay + (by - ay) * 0.6, x = hw * (y - ay) / (by - ay) * 0.92;
    s += `<path d="M${200 - x} ${y} Q200 ${y + 30} ${200 + x} ${y}" fill="none" stroke="#f1cf6a" stroke-width="3.4" stroke-dasharray="0.1 7" stroke-linecap="round"/>`;
  });

  let n = 0;
  tiers.forEach(([ay, by, hw]) => {
    const rows = Math.max(2, Math.round((by - ay) / 26 * density));
    for (let r = 1; r <= rows; r++) {
      const y = ay + (by - ay) * (r / (rows + 0.6));
      const half = hw * (y - ay) / (by - ay) * 0.84;
      const cnt = Math.max(1, Math.round(half * 2 / 38 / Math.max(0.6, density)));
      for (let c = 0; c < cnt; c++) {
        const x = 200 - half + (cnt === 1 ? half : (c / (cnt - 1)) * half * 2) + (Math.random() - 0.5) * 8;
        const yy = y + Math.sin(c * 1.3) * 5 + (Math.random() - 0.5) * 4;
        const k = n++ % LIGHT_COLORS.length;
        s += `<g class="bulb" style="--d:${(Math.random() * 3).toFixed(2)}s;--t:${(1.2 + Math.random() * 1.6).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="11" fill="url(#${id}h${k})"/><circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="3.2" fill="${LIGHT_COLORS[k]}"/></g>`;
      }
    }
  });

  const orn = Math.round(16 * density);
  for (let i = 0; i < orn; i++) {
    const [ay, by, hw] = tiers[(Math.random() * 4) | 0];
    const y = rand(ay + 34, by - 12), half = hw * (y - ay) / (by - ay) * 0.78, x = 200 + rand(-half, half), r = rand(6, 9.5), k = i % ORN_COLORS.length;
    s += `<g><rect x="${(x - 2).toFixed(1)}" y="${(y - r - 3).toFixed(1)}" width="4" height="4" fill="#d4af37"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#${id}o${k})"/><circle cx="${(x - r * 0.35).toFixed(1)}" cy="${(y - r * 0.4).toFixed(1)}" r="${(r * 0.18).toFixed(1)}" fill="#fff" opacity=".8"/></g>`;
  }

  s += `<circle class="star-glow" cx="200" cy="56" r="62" fill="url(#${id}sg)"/>`;
  s += `<path d="${starPath(200, 56, 27, 11.5)}" fill="url(#${id}s)" stroke="#fff3b0" stroke-width="1.2" stroke-linejoin="round"/>`;
  return s;
}

/** Untai lampu Natal di bagian atas halaman greeting. */
function buildLightString(svg) {
  const W = innerWidth, segW = W / Math.ceil(W / 190);
  svg.setAttribute('viewBox', `0 0 ${W} 90`);
  let d = 'M0 6', bulbs = '', k = 0;
  const perSeg = 5;
  for (let x0 = 0; x0 < W - 1; x0 += segW) {
    const x1 = x0 + segW, cx = x0 + segW / 2;
    d += ` Q${cx} 62 ${x1} 6`;
    for (let i = 0; i < perSeg; i++) {
      const t = (i + 0.5) / perSeg, mt = 1 - t;
      const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
      const y = mt * mt * 6 + 2 * mt * t * 62 + t * t * 6 + 7;
      const c = LIGHT_COLORS[k++ % LIGHT_COLORS.length];
      bulbs += `<g class="bulb" style="--d:${(Math.random() * 3).toFixed(2)}s;--t:${(1.2 + Math.random() * 1.6).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="${c}" opacity=".18"/><rect x="${(x - 2).toFixed(1)}" y="${(y - 9).toFixed(1)}" width="4" height="5" fill="#2a2a2a"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="4" ry="5.6" fill="${c}"/></g>`;
    }
  }
  svg.innerHTML = `<path d="${d}" fill="none" stroke="#1c1c1c" stroke-width="2"/>${bulbs}`;
}

/** Rusa kutub (SVG), menghadap kanan. `lead` = Rudolph dengan hidung merah menyala. */
function deerMarkup(lead) {
  const leg = (x, cls, col, delay) =>
    `<g class="leg ${cls}" style="animation-delay:${delay}s"><rect x="${x}" y="86" width="8" height="40" rx="4" fill="${col}"/><rect x="${x}" y="121" width="8" height="6" rx="3" fill="#241408"/></g>`;
  return `
    ${leg(98, 'a', '#4a2a14', -0.35)}${leg(40, 'a', '#4a2a14', 0)}
    <ellipse cx="22" cy="64" rx="7" ry="5" fill="#f1e7d6"/>
    <ellipse cx="70" cy="72" rx="50" ry="24" fill="#7a4a28"/>
    <ellipse cx="70" cy="86" rx="38" ry="9" fill="#a06f46" opacity=".55"/>
    ${leg(110, 'b', '#6b3f22', 0)}${leg(52, 'b', '#6b3f22', -0.35)}
    <path d="M102 58 L132 26 L150 38 L122 84 Z" fill="#7a4a28"/>
    <path d="M108 52 L110 92" stroke="#c8102e" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="110" cy="78" r="4.5" fill="#e6c35c"/>
    <ellipse cx="150" cy="34" rx="19" ry="12" transform="rotate(28 150 34)" fill="#7a4a28"/>
    <ellipse cx="166" cy="44" rx="11" ry="8" transform="rotate(28 166 44)" fill="#8a5a36"/>
    <ellipse cx="138" cy="22" rx="4" ry="8" transform="rotate(-30 138 22)" fill="#6b3f22"/>
    <circle cx="153" cy="31" r="2.3" fill="#111"/>
    ${lead ? '<circle class="nose-glow" cx="176" cy="47" r="13" fill="#ff3b3b" filter="url(#sl-glow)"/><circle cx="176" cy="47" r="5" fill="#ff2d2d"/>' : '<circle cx="176" cy="47" r="4.5" fill="#2b1a10"/>'}
    <path d="M142 24 L136 4 M136 4 L127 -2 M137 12 L146 4 M150 22 L156 2 M156 2 L148 -5 M156 11 L165 4" fill="none" stroke="#d9b98a" stroke-width="3.5" stroke-linecap="round"/>`;
}

function buildSleigh() {
  const g = $('#deerGroup');
  g.innerHTML = [340, 520, 700].map((x, i) =>
    `<g transform="translate(${x} 84) scale(.95)"><g class="deer-bob" style="animation-delay:${-i * 0.23}s">${deerMarkup(i === 2)}</g></g>`
  ).join('');
}

/* ------------------------------------------------------------
   7. PAGES — state halaman & transisi
   ------------------------------------------------------------ */
const Pages = (() => {
  const pages = $$('.page');
  const veil = $('#veil'), journeyEl = $('#journey'), sleigh = $('#sleigh');
  let current = 'intro', busy = false;

  function show(name, opts = {}) {
    current = name;
    document.body.dataset.page = name;
    pages.forEach(p => p.classList.toggle('is-active', p.dataset.page === name));
    if (name !== 'greeting') Greeting.cancel();
    if (name !== 'booth') Booth.stop();
    if (name === 'greeting') Greeting.play(opts.delay ?? 600);
    if (name === 'booth') { $('#boothScroll').scrollTop = 0; Booth.enter(); }
  }

  /** Transisi sederhana (fade hitam) — dipakai tombol Back & Capture. */
  async function fade(name) {
    if (busy || name === current) return;
    busy = true;
    veil.classList.add('on'); await sleep(580);
    show(name);
    await sleep(150); veil.classList.remove('on'); await sleep(600);
    busy = false;
  }

  /** Transisi sinematik: Santa's Journey. */
  function spark() {
    const r = $('#santaSvg').getBoundingClientRect();
    if (r.right < 0 || r.left > innerWidth) return;
    const el = document.createElement('i'), s = rand(4, 11);
    el.className = 'trail-spark';
    el.style.cssText = `left:${r.left + r.width * 0.02 + rand(-6, 6)}px;top:${r.top + r.height * 0.62 + rand(-18, 24)}px;width:${s}px;height:${s}px;--dx:${rand(-70, -10)}px;--dy:${rand(-20, 40)}px`;
    journeyEl.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }
  async function journey(name) {
    if (busy) return;
    if (reduceMotion) return fade(name);
    busy = true;
    journeyEl.classList.add('on');
    await sleep(700);
    sleigh.classList.add('fly');
    const trail = setInterval(spark, 45);
    await sleep(2700);
    show(name, { delay: 1700 });            // halaman diganti saat layar tertutup penuh
    await sleep(2000);
    journeyEl.classList.remove('on');       // tirai membuka perlahan
    await sleep(1000);
    clearInterval(trail); sleigh.classList.remove('fly');
    busy = false;
  }

  return {
    show, fade, journey,
    get current() { return current; },
    get busy() { return busy; }
  };
})();

/* ------------------------------------------------------------
   8. INTRO — halaman pertama
   ------------------------------------------------------------ */
const Intro = (() => {
  const page = $('#page-intro'), wrap = $('#treeWrap'), tag = $('#introTag'), enter = $('#enterWrap'), hint = $('#soundHint');
  let ran = false;

  function buildTree() {
    $('#tree').innerHTML = treeMarkup('t1', 1);
    const box = $('#treeSparkles'), f = document.createDocumentFragment();
    for (let i = 0; i < 34; i++) {
      const p = document.createElement('i');
      p.style.cssText = `--x:${rand(2, 96).toFixed(1)}%;--y:${rand(4, 96).toFixed(1)}%;--s:${rand(3, 8).toFixed(1)}px;--d:${rand(3.5, 7).toFixed(1)}s;--dl:${rand(0, 5).toFixed(1)}s;--dx:${rand(-14, 14).toFixed(0)}px`;
      f.appendChild(p);
    }
    box.appendChild(f);
  }

  async function run() {
    if (ran) return; ran = true;
    await sleep(1800);                           // layar hitam pekat
    Snow.start(7);                               // salju mulai turun perlahan
    await sleep(2800);
    const ok = await Music.start();              // musik fade-in 5 detik
    if (!ok) { hint.classList.add('show'); Music.armGesture(() => hint.classList.remove('show')); }
    await sleep(900);
    Music.showControls();
    page.classList.add('tree-up'); wrap.classList.add('rise');
    await sleep(2800);
    wrap.classList.add('lit');                   // lampu berkedip + partikel cahaya
    await sleep(1500);
    tag.classList.add('show');
    await sleep(2200);
    enter.classList.add('show');
  }

  return {
    init() {
      buildTree();
      $('#enterBtn').addEventListener('click', async () => {
        if (Pages.busy) return;
        Music.start();                            // klik = gesture, pastikan musik berjalan
        hint.classList.remove('show');
        Pages.journey('greeting');
      });
    },
    run
  };
})();

/* ------------------------------------------------------------
   9. GREETING — halaman kedua
   ------------------------------------------------------------ */
const EN_TEXT = 'May this Christmas bring endless happiness, warmth, peace, and beautiful memories into your life.';
const ID_TEXT = 'Semoga Natal ini membawa kebahagiaan, kedamaian, kehangatan, dan harapan baru bagi setiap langkah kehidupan.';

const Greeting = (() => {
  const title = $('#greetingTitle'), eyebrow = $('#greetEyebrow'), actions = $('#greetingActions');
  const en = $('#greetingEn .live'), id = $('#greetingId .live');
  let played = false, token = 0;

  function buildTitle() {
    title.innerHTML = ''; let i = 0;
    'MERRY CHRISTMAS'.split(' ').forEach((word, wi) => {
      const w = document.createElement('span'); w.className = 'word'; w.setAttribute('aria-hidden', 'true');
      [...word].forEach(ch => { const s = document.createElement('span'); s.className = 'letter'; s.textContent = ch; s.style.setProperty('--i', i++); w.appendChild(s); });
      title.appendChild(w);
      if (wi === 0) title.appendChild(document.createTextNode(' '));
    });
  }
  async function type(el, text, speed, my) {
    el.textContent = ''; el.classList.add('typing');
    for (const ch of text) {
      if (my !== token) return false;
      el.textContent += ch; await sleep(speed);
    }
    el.classList.remove('typing');
    return true;
  }
  function reset() {
    title.classList.remove('reveal', 'instant'); eyebrow.classList.remove('show'); actions.classList.remove('show');
    en.textContent = ''; id.textContent = ''; en.classList.remove('typing'); id.classList.remove('typing');
  }

  async function play(delay = 0) {
    const my = ++token;
    reset();
    if (played) {                                  // kunjungan berikutnya: tampil langsung
      title.classList.add('reveal', 'instant'); eyebrow.classList.add('show');
      en.textContent = EN_TEXT; id.textContent = ID_TEXT; actions.classList.add('show');
      return;
    }
    await sleep(delay); if (my !== token) return;
    eyebrow.classList.add('show'); await sleep(600); if (my !== token) return;
    title.classList.add('reveal'); await sleep(2300); if (my !== token) return;
    if (!(await type(en, EN_TEXT, 32, my))) return;
    await sleep(350);
    if (!(await type(id, ID_TEXT, 26, my))) return;
    actions.classList.add('show'); played = true;
  }

  return {
    init() {
      buildTitle();
      $$('#greetingEn .ghost').forEach(e => (e.textContent = EN_TEXT));
      $$('#greetingId .ghost').forEach(e => (e.textContent = ID_TEXT));
      title.setAttribute('aria-label', 'Merry Christmas');

      // dekorasi
      makeStars($('#starsGreeting'), 90);
      $('#miniTreeL').innerHTML = treeMarkup('t2', 0.8);
      $('#miniTreeR').innerHTML = treeMarkup('t3', 0.8);
      const gs = $('#goldStars'); gs.style.inset = '0';
      for (let i = 0; i < 9; i++) {
        const s = document.createElement('i'); s.className = 'gstar';
        s.style.cssText = `--x:${rand(4, 94).toFixed(1)}%;--y:${rand(14, 70).toFixed(1)}%;--s:${rand(9, 20).toFixed(0)}px;--d:${rand(1.6, 4).toFixed(1)}s;--dl:${rand(0, 3).toFixed(1)}s`;
        gs.appendChild(s);
      }
      buildLightString($('#lightString'));
      let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => buildLightString($('#lightString')), 200); });

      // parallax ringan
      const els = $$('.px[data-depth]'); let tx = 0, ty = 0, cx = 0, cy = 0;
      addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
      if (!reduceMotion) {
        (function loop() {
          if (Pages.current === 'greeting') {
            cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
            for (const el of els) { const d = +el.dataset.depth; el.style.transform = `translate3d(${(-cx * d).toFixed(2)}px,${(-cy * d * 0.6).toFixed(2)}px,0)`; }
          }
          requestAnimationFrame(loop);
        })();
      }

      $('#wishBtn').addEventListener('click', e => { FX.burstAt(e.currentTarget, 110); Wishes.open(); });
      $('#captureBtn').addEventListener('click', e => { FX.burstAt(e.currentTarget, 110); Pages.fade('booth'); });
    },
    play, cancel() { token++; }
  };
})();

const Wishes = (() => {
  const modal = $('#wishModal'), name = $('#wishName'), text = $('#wishText');
  let dirty = false;
  const compose = () => {
    const n = name.value.trim();
    return `${n ? `Dear ${n},\n\n` : ''}Merry Christmas! 🎄✨\n\n${EN_TEXT}\n\n${ID_TEXT}`;
  };
  function open() { dirty = false; name.value = ''; text.value = compose(); modal.classList.add('open'); setTimeout(() => name.focus(), 300); }
  function close() { modal.classList.remove('open'); }
  async function copy() {
    try { await navigator.clipboard.writeText(text.value); }
    catch { text.select(); document.execCommand('copy'); }
    Toast.show('Ucapan disalin ke clipboard ✨'); FX.burstAt($('#wishCopy'), 70);
  }
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: 'Merry Christmas', text: text.value }); FX.burstAt($('#wishShare'), 90); }
      catch (e) { if (e.name !== 'AbortError') copy(); }
    } else copy();
  }
  return {
    init() {
      name.addEventListener('input', () => { if (!dirty) text.value = compose(); });
      text.addEventListener('input', () => { dirty = true; });
      $('#wishClose').addEventListener('click', close);
      $('#wishCopy').addEventListener('click', copy);
      $('#wishShare').addEventListener('click', share);
      modal.addEventListener('click', e => { if (e.target === modal) close(); });
      addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    },
    open
  };
})();

/* ------------------------------------------------------------
   10. FRAMES (digambar dengan Canvas) & FILTERS
   Satu fungsi gambar dipakai untuk: thumbnail, preview live,
   dan hasil akhir foto — sehingga hasil unduhan sama persis.
   ------------------------------------------------------------ */
const Frames = (() => {
  const TAU = Math.PI * 2, YEAR = new Date().getFullYear();

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function ring(ctx, w, h, t) { ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(t, t, w - 2 * t, h - 2 * t); ctx.fill('evenodd'); }
  function starShape(ctx, x, y, R, r, n = 5) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const rad = i % 2 ? r : R, a = -Math.PI / 2 + i * Math.PI / n; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    ctx.closePath();
  }
  function sparkle4(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.closePath();
  }
  function bauble(ctx, x, y, r, col) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, shade(col, 0.6)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.45));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d4af37'; ctx.fillRect(x - r * 0.22, y - r * 1.2, r * 0.44, r * 0.3);
  }
  function snowflake(ctx, x, y, r, lw) {
    ctx.save(); ctx.translate(x, y); ctx.lineWidth = lw; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3); ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(r, 0);
      ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.78, r * 0.22);
      ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.78, -r * 0.22);
      ctx.moveTo(r * 0.3, 0); ctx.lineTo(r * 0.42, r * 0.12);
      ctx.moveTo(r * 0.3, 0); ctx.lineTo(r * 0.42, -r * 0.12);
      ctx.stroke();
    }
    ctx.restore();
  }
  function holly(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    [-0.6, 0.6, 0].forEach(a => {
      ctx.save(); ctx.rotate(a);
      const g = ctx.createLinearGradient(0, 0, s, 0); g.addColorStop(0, '#0e5a32'); g.addColorStop(1, '#34a862');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.5, -s * 0.36, s, 0); ctx.quadraticCurveTo(s * 0.5, s * 0.36, 0, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
      ctx.restore();
    });
    [[0.06, 0.02], [0.17, -0.1], [0.15, 0.12]].forEach(([bx, by]) => {
      const g = ctx.createRadialGradient(bx * s - s * 0.03, by * s - s * 0.03, 0, bx * s, by * s, s * 0.13);
      g.addColorStop(0, '#ff7a7a'); g.addColorStop(1, '#a00d1c'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx * s, by * s, s * 0.11, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }
  function pine(ctx, x, y, h, col, snow) {
    const hw = [0.2 * h, 0.3 * h, 0.4 * h];
    ctx.fillStyle = col;
    for (let i = 0; i < 3; i++) {
      const top = y - h + i * h * 0.28, bot = top + h * 0.42;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + hw[i], bot); ctx.lineTo(x - hw[i], bot); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#5a3a1c'; ctx.fillRect(x - h * 0.04, y - h * 0.08, h * 0.08, h * 0.08);
    if (snow) {
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      for (let i = 0; i < 3; i++) {
        const top = y - h + i * h * 0.28, bot = top + h * 0.42, k = 0.42;
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + hw[i] * k, top + (bot - top) * k); ctx.lineTo(x - hw[i] * k, top + (bot - top) * k); ctx.closePath(); ctx.fill();
      }
    }
  }
  function santaHat(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const g = ctx.createLinearGradient(0, -s, 0, 0); g.addColorStop(0, '#e63946'); g.addColorStop(1, '#a4161a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-s * 0.5, 0);
    ctx.quadraticCurveTo(-s * 0.4, -s * 0.95, s * 0.3, -s * 0.95);
    ctx.quadraticCurveTo(s * 0.78, -s * 0.9, s * 0.72, -s * 0.36);
    ctx.lineTo(s * 0.5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-s * 0.6, -s * 0.12, s * 1.2, s * 0.24, s * 0.12) : ctx.rect(-s * 0.6, -s * 0.12, s * 1.2, s * 0.24); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.72, -s * 0.36, s * 0.14, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function bow(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = col;
    [-1, 1].forEach(d => {
      ctx.save(); ctx.rotate(d * 0.5); ctx.beginPath(); ctx.ellipse(d * s * 0.55, 0, s * 0.55, s * 0.34, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(col, -0.25); ctx.beginPath(); ctx.ellipse(d * s * 0.55, 0, s * 0.3, s * 0.16, 0, 0, TAU); ctx.fill(); ctx.fillStyle = col; ctx.restore();
    });
    ctx.beginPath(); ctx.moveTo(-s * 0.1, 0); ctx.lineTo(-s * 0.5, s * 0.9); ctx.lineTo(-s * 0.2, s * 0.75); ctx.lineTo(0, s); ctx.lineTo(s * 0.2, s * 0.75); ctx.lineTo(s * 0.5, s * 0.9); ctx.lineTo(s * 0.1, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, TAU); ctx.fillStyle = shade(col, 0.2); ctx.fill();
    ctx.restore();
  }
  function giftBox(ctx, x, y, s, col, rib) {
    ctx.fillStyle = col; ctx.fillRect(x, y, s, s * 0.8);
    ctx.fillStyle = shade(col, -0.2); ctx.fillRect(x - s * 0.05, y - s * 0.16, s * 1.1, s * 0.2);
    ctx.fillStyle = rib; ctx.fillRect(x + s * 0.43, y - s * 0.16, s * 0.14, s * 0.96);
    bow(ctx, x + s * 0.5, y - s * 0.2, s * 0.3, rib);
  }
  function caption(ctx, w, h, u, t, color) {
    if (u < 2) return;
    ctx.save(); ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${2.5 * u}px Cinzel, Georgia, serif`;
    ctx.fillText(`MERRY CHRISTMAS  •  ${YEAR}`, w / 2, h - t / 2 + 0.1 * u);
    ctx.restore();
  }

  /* ---- 1. Classic Christmas ---- */
  function classic(ctx, w, h, u) {
    const t = 5.8 * u;
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#b3141f'); g.addColorStop(.5, '#8c0f1a'); g.addColorStop(1, '#b3141f');
    ctx.fillStyle = g; ring(ctx, w, h, t);
    ctx.fillStyle = '#1b5e3a'; ctx.beginPath(); ctx.rect(t, t, w - 2 * t, h - 2 * t); ctx.rect(t + 1.5 * u, t + 1.5 * u, w - 2 * (t + 1.5 * u), h - 2 * (t + 1.5 * u)); ctx.fill('evenodd');
    ctx.strokeStyle = '#e6c35c'; ctx.lineWidth = 0.5 * u; ctx.strokeRect(t + 1.5 * u, t + 1.5 * u, w - 2 * (t + 1.5 * u), h - 2 * (t + 1.5 * u));
    ctx.setLineDash([1.4 * u, 1.2 * u]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.45 * u;
    ctx.strokeRect(t * 0.5, t * 0.5, w - t, h - t); ctx.setLineDash([]);
    const n = Math.max(5, Math.round(w / (15 * u))), cols = ['#d4af37', '#c0c8d6', '#2a6fdb', '#d4af37', '#e63946'];
    for (let i = 0; i < n; i++) {
      const x = w * (i + 0.5) / n, len = (1.5 + (i % 3) * 1.8) * u + t * 0.3, r = 2.1 * u;
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.25 * u; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, t * 0.5 + len); ctx.stroke();
      bauble(ctx, x, t * 0.5 + len + r, r, cols[i % cols.length]);
    }
    const s = 7 * u;
    holly(ctx, t * 0.2, h - t * 0.2, s, -Math.PI / 4); holly(ctx, w - t * 0.2, h - t * 0.2, s, -3 * Math.PI / 4);
    holly(ctx, t * 0.2, t * 0.2, s, Math.PI / 4); holly(ctx, w - t * 0.2, t * 0.2, s, 3 * Math.PI / 4);
    caption(ctx, w, h, u, t, '#f4e3a1');
  }

  /* ---- 2. Golden Christmas ---- */
  function golden(ctx, w, h, u) {
    const t = 5.4 * u;
    const base = ctx.createLinearGradient(0, 0, w, h); base.addColorStop(0, '#3b0a14'); base.addColorStop(.5, '#1a0508'); base.addColorStop(1, '#3b0a14');
    ctx.fillStyle = base; ring(ctx, w, h, t);
    const gold = ctx.createLinearGradient(0, 0, w, h);
    ['#fff1b0', '#d4af37', '#8c6a14', '#f6dc82', '#d4af37'].forEach((c, i, a) => gold.addColorStop(i / (a.length - 1), c));
    ctx.save(); ctx.shadowColor = 'rgba(255,200,80,.9)'; ctx.shadowBlur = 2.4 * u; ctx.strokeStyle = gold;
    ctx.lineWidth = 0.9 * u; ctx.strokeRect(1.2 * u, 1.2 * u, w - 2.4 * u, h - 2.4 * u);
    ctx.lineWidth = 0.6 * u; ctx.strokeRect(t - 0.2 * u, t - 0.2 * u, w - 2 * t + 0.4 * u, h - 2 * t + 0.4 * u);
    ctx.restore();
    [[t / 2, t / 2], [w - t / 2, t / 2], [t / 2, h - t / 2], [w - t / 2, h - t / 2]].forEach(([x, y]) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = gold; ctx.shadowColor = 'rgba(255,200,80,.8)'; ctx.shadowBlur = 1.6 * u;
      ctx.fillRect(-2.3 * u, -2.3 * u, 4.6 * u, 4.6 * u); ctx.restore();
      ctx.fillStyle = '#3b0a14'; ctx.beginPath(); ctx.arc(x, y, 1 * u, 0, TAU); ctx.fill();
    });
    [[w / 2, t / 2], [w / 2, h - t / 2], [t / 2, h / 2], [w - t / 2, h / 2]].forEach(([x, y]) => {
      ctx.fillStyle = gold; starShape(ctx, x, y, 1.8 * u, 0.8 * u); ctx.fill();
    });
    const r = rng(7); ctx.fillStyle = '#fff6cf';
    for (let i = 0; i < 16; i++) {
      const side = i % 4, p = r(), off = r() * t * 0.7 + t * 0.12, s = (0.7 + r() * 1.1) * u;
      const x = side < 2 ? p * w : (side === 2 ? off : w - off), y = side < 2 ? (side === 0 ? off : h - off) : p * h;
      sparkle4(ctx, x, y, s); ctx.fill();
    }
    caption(ctx, w, h, u, t, '#f6dc82');
  }

  /* ---- 3. Snowy Christmas ---- */
  function snowy(ctx, w, h, u) {
    const t = 5.8 * u, r = rng(3);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#eaf8ff'); g.addColorStop(.5, '#a9d8f2'); g.addColorStop(1, '#eaf8ff');
    ctx.fillStyle = g; ring(ctx, w, h, t);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.6 * u; ctx.strokeRect(t, t, w - 2 * t, h - 2 * t);
    ctx.strokeStyle = 'rgba(80,150,200,.55)'; ctx.lineWidth = 0.3 * u;
    for (let i = 0; i < 12; i++) snowflake(ctx, r() * w, (r() < 0.5 ? t * 0.5 : h - t * 0.5) + (r() - 0.5) * t * 0.3, (0.9 + r() * 1.1) * u, 0.3 * u);
    let x = t;
    while (x < w - t) {
      const wi = (1.2 + r() * 1.6) * u, len = (2 + r() * 5.5) * u;
      const ig = ctx.createLinearGradient(0, t, 0, t + len); ig.addColorStop(0, 'rgba(255,255,255,.95)'); ig.addColorStop(1, 'rgba(150,210,245,.75)');
      ctx.fillStyle = ig; ctx.beginPath(); ctx.moveTo(x, t - 0.2 * u); ctx.lineTo(x + wi, t - 0.2 * u); ctx.lineTo(x + wi / 2, t + len); ctx.closePath(); ctx.fill();
      x += wi + (0.4 + r() * 0.8) * u;
    }
    ctx.fillStyle = '#fff';
    for (let xx = t; xx < w - t; xx += 3.2 * u) { const rr = (1.6 + r() * 1.6) * u; ctx.beginPath(); ctx.arc(xx, h - t + 0.3 * u, rr, Math.PI, 0); ctx.fill(); }
    ctx.save(); ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(0,70,140,.7)'; ctx.shadowBlur = 1.2 * u;
    [[t + 2.2 * u, t + 2.4 * u], [w - t - 2.2 * u, t + 2.4 * u]].forEach(([cx, cy]) => snowflake(ctx, cx, cy, 4.6 * u, 0.5 * u));
    snowflake(ctx, t + 3 * u, h - t - 3.6 * u, 3.4 * u, 0.45 * u); snowflake(ctx, w - t - 3 * u, h - t - 3.6 * u, 3.4 * u, 0.45 * u);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(t + r() * (w - 2 * t), t + r() * (h - 2 * t), (0.25 + r() * 0.4) * u, 0, TAU); ctx.fill(); }
    caption(ctx, w, h, u, t, '#2b6a94');
  }

  /* ---- 4. Santa's Gift ---- */
  function santa(ctx, w, h, u) {
    const t = 5.6 * u;
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c1121f'); g.addColorStop(1, '#8a0e1a');
    ctx.fillStyle = g; ring(ctx, w, h, t);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(t, t, w - 2 * t, h - 2 * t); ctx.clip('evenodd');
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (let y = 0, row = 0; y < h; y += 2.4 * u, row++) for (let x = (row % 2) * 1.3 * u; x < w; x += 2.6 * u) { ctx.beginPath(); ctx.arc(x, y, 0.32 * u, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = '#f4d36b'; ctx.lineWidth = 0.7 * u; ctx.strokeRect(t, t, w - 2 * t, h - 2 * t);
    const gold = ctx.createLinearGradient(0, 0, 0, t); gold.addColorStop(0, '#fff0b0'); gold.addColorStop(1, '#c79a2c');
    ctx.fillStyle = gold; ctx.fillRect(w / 2 - 1.6 * u, 0, 3.2 * u, t);
    bow(ctx, w / 2, t * 0.55, 6.4 * u, '#e6b93f');
    santaHat(ctx, 10.5 * u, 11.5 * u, 11 * u, -0.2);
    giftBox(ctx, t + 1.5 * u, h - t - 6.8 * u, 7 * u, '#1b7a4a', '#f4d36b');
    giftBox(ctx, t + 9.2 * u, h - t - 4.4 * u, 5 * u, '#2a6fdb', '#ffffff');
    giftBox(ctx, w - t - 8.5 * u, h - t - 6.8 * u, 7 * u, '#9b1d6f', '#f4d36b');
    giftBox(ctx, w - t - 14.2 * u, h - t - 4.4 * u, 5 * u, '#d4af37', '#c1121f');
    caption(ctx, w, h, u, t, '#fff4cc');
  }

  /* ---- 5. Winter Wonderland ---- */
  function winter(ctx, w, h, u) {
    const t = 5 * u, r = rng(11);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0c3a28'); g.addColorStop(1, '#114b33');
    ctx.fillStyle = g; ring(ctx, w, h, t);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 26; i++) { ctx.globalAlpha = 0.5 + r() * 0.5; ctx.beginPath(); ctx.arc(r() * w, r() < 0.5 ? r() * t : h - r() * t, (0.2 + r() * 0.3) * u, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#e6c35c'; ctx.lineWidth = 0.5 * u; ctx.strokeRect(t, t, w - 2 * t, h - 2 * t);
    const n = Math.max(6, Math.round(w / (11 * u)));
    for (let i = 0; i < n; i++) {
      const x = t + (i + 0.5) * (w - 2 * t) / n + (r() - 0.5) * 3 * u, ph = (9 + r() * 8) * u;
      pine(ctx, x, h - t + 0.5 * u, ph, i % 2 ? '#0d4a2e' : '#136338', true);
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(t, h - t);
    for (let x = t; x <= w - t; x += u) ctx.lineTo(x, h - t - (1.6 + Math.sin(x / (7 * u)) * 0.9 + Math.sin(x / (3.1 * u)) * 0.4) * u);
    ctx.lineTo(w - t, h - t); ctx.closePath(); ctx.fill();
    for (let x = t; x < w - t; x += 3.2 * u) { ctx.beginPath(); ctx.arc(x + 1.6 * u, t, (1.3 + r() * 1.2) * u, 0, Math.PI); ctx.fill(); }
    const gold = ctx.createLinearGradient(0, 0, 1, 1);
    ctx.save(); ctx.shadowColor = 'rgba(255,210,74,.9)'; ctx.shadowBlur = 1.6 * u; ctx.fillStyle = '#ffd24a';
    starShape(ctx, t + 4 * u, t + 5.5 * u, 3 * u, 1.25 * u); ctx.fill();
    starShape(ctx, w - t - 4 * u, t + 5.5 * u, 3 * u, 1.25 * u); ctx.fill();
    starShape(ctx, w / 2, t + 3.5 * u, 2 * u, 0.85 * u); ctx.fill();
    ctx.restore(); void gold;
    ctx.fillStyle = '#fff6cf';
    for (let i = 0; i < 6; i++) { sparkle4(ctx, t + 8 * u + r() * (w - 2 * t - 16 * u), t + 2 * u + r() * 6 * u, (0.5 + r() * 0.8) * u); ctx.fill(); }
    caption(ctx, w, h, u, t, '#f4e3a1');
  }

  const list = [
    { id: 'classic', name: 'Classic Christmas', fn: classic },
    { id: 'golden', name: 'Golden Christmas', fn: golden },
    { id: 'snowy', name: 'Snowy Christmas', fn: snowy },
    { id: 'santa', name: "Santa's Gift", fn: santa },
    { id: 'winter', name: 'Winter Wonderland', fn: winter },
    { id: 'none', name: 'No Frame', fn: null }
  ];
  function draw(ctx, w, h, id) {
    const f = list.find(x => x.id === id);
    if (!f || !f.fn) return;
    ctx.save(); f.fn(ctx, w, h, Math.min(w, h) / 100); ctx.restore();
  }
  return { list, draw };
})();

const Filters = (() => {
  const cssOf = a => [
    a.brightness != null && `brightness(${a.brightness})`, a.contrast != null && `contrast(${a.contrast})`,
    a.saturate != null && `saturate(${a.saturate})`, a.sepia != null && `sepia(${a.sepia})`,
    a.hue != null && `hue-rotate(${a.hue}deg)`
  ].filter(Boolean).join(' ');

  const tint = (c, w, h, color, mode) => { c.save(); c.globalCompositeOperation = mode; c.fillStyle = color; c.fillRect(0, 0, w, h); c.restore(); };
  const vignette = (c, w, h, alpha, rgb = '0,0,0') => {
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) / 2);
    g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},${alpha})`);
    c.save(); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
  };
  const glow = (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.1, 0, w / 2, h * 0.1, Math.max(w, h) * 0.8);
    g.addColorStop(0, 'rgba(255,220,130,.55)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
  };

  const list = [
    { id: 'none', name: 'Original', adj: {}, swatch: 'linear-gradient(135deg,#777,#ddd)' },
    { id: 'warm', name: 'Warm Christmas', adj: { brightness: 1.05, contrast: 1.05, saturate: 1.2, sepia: 0.28, hue: -8 },
      overlay: (c, w, h) => tint(c, w, h, 'rgba(255,150,50,.3)', 'soft-light'), swatch: 'linear-gradient(135deg,#ffb347,#c96a1b)' },
    { id: 'snowy', name: 'Snowy Blue', adj: { brightness: 1.08, contrast: 1.05, saturate: 1.15, sepia: 0.35, hue: 170 },
      overlay: (c, w, h) => tint(c, w, h, 'rgba(120,180,255,.3)', 'soft-light'), swatch: 'linear-gradient(135deg,#bfe6ff,#3d7fc4)' },
    { id: 'vintage', name: 'Vintage Christmas', adj: { brightness: 1.05, contrast: 0.92, saturate: 0.85, sepia: 0.55 },
      overlay: (c, w, h) => { tint(c, w, h, 'rgba(255,235,200,.12)', 'lighten'); vignette(c, w, h, 0.5, '30,15,0'); }, swatch: 'linear-gradient(135deg,#d8bf93,#7d5a32)' },
    { id: 'golden', name: 'Golden Glow', adj: { brightness: 1.08, contrast: 1.08, saturate: 1.3, sepia: 0.2 },
      overlay: (c, w, h) => glow(c, w, h), swatch: 'linear-gradient(135deg,#fff1b0,#d4a017)' },
    { id: 'red', name: 'Festive Red', adj: { saturate: 1.35, contrast: 1.1, sepia: 0.2, hue: -18 },
      overlay: (c, w, h) => { tint(c, w, h, 'rgba(220,30,40,.38)', 'soft-light'); vignette(c, w, h, 0.4, '90,0,10'); }, swatch: 'linear-gradient(135deg,#ff6b6b,#9b0f1d)' }
  ].map(f => ({ ...f, css: cssOf(f.adj) }));

  /** Fallback piksel untuk browser tanpa dukungan ctx.filter (mis. Safari lama). */
  function pixels(d, a) {
    const b = a.brightness ?? 1, k = a.contrast ?? 1, s = a.saturate ?? 1, sp = a.sepia ?? 0, hr = (a.hue ?? 0) * Math.PI / 180;
    const c = Math.cos(hr), sn = Math.sin(hr), ia = 1 - sp;
    const H = [
      0.213 + c * 0.787 - sn * 0.213, 0.715 - c * 0.715 - sn * 0.715, 0.072 - c * 0.072 + sn * 0.928,
      0.213 - c * 0.213 + sn * 0.143, 0.715 + c * 0.285 + sn * 0.140, 0.072 - c * 0.072 - sn * 0.283,
      0.213 - c * 0.213 - sn * 0.787, 0.715 - c * 0.715 + sn * 0.715, 0.072 + c * 0.928 + sn * 0.072
    ];
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] * b, g = d[i + 1] * b, bl = d[i + 2] * b;
      r = (r - 128) * k + 128; g = (g - 128) * k + 128; bl = (bl - 128) * k + 128;
      let r1 = (0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * bl;
      let g1 = (0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * bl;
      let b1 = (0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * bl;
      if (sp) {
        const r2 = (0.393 + 0.607 * ia) * r1 + (0.769 - 0.769 * ia) * g1 + (0.189 - 0.189 * ia) * b1;
        const g2 = (0.349 - 0.349 * ia) * r1 + (0.686 + 0.314 * ia) * g1 + (0.168 - 0.168 * ia) * b1;
        const b2 = (0.272 - 0.272 * ia) * r1 + (0.534 - 0.534 * ia) * g1 + (0.131 + 0.869 * ia) * b1;
        r1 = r2; g1 = g2; b1 = b2;
      }
      if (hr) {
        const r3 = H[0] * r1 + H[1] * g1 + H[2] * b1, g3 = H[3] * r1 + H[4] * g1 + H[5] * b1, b3 = H[6] * r1 + H[7] * g1 + H[8] * b1;
        r1 = r3; g1 = g3; b1 = b3;
      }
      d[i] = r1 < 0 ? 0 : r1 > 255 ? 255 : r1; d[i + 1] = g1 < 0 ? 0 : g1 > 255 ? 255 : g1; d[i + 2] = b1 < 0 ? 0 : b1 > 255 ? 255 : b1;
    }
  }
  const get = id => list.find(f => f.id === id) || list[0];
  return { list, get, pixels };
})();

/* ------------------------------------------------------------
   11. BOOTH — halaman ketiga
   ------------------------------------------------------------ */
const Booth = (() => {
  const root = $('#booth'), stage = $('#stage'), video = $('#video'), overlay = $('#frameOverlay'), octx = overlay.getContext('2d');
  const msg = $('#stageMsg'), countEl = $('#countdown'), flashEl = $('#flash'), resultImg = $('#resultImg');
  const camBtn = $('#camBtn'), switchBtn = $('#switchBtn'), shotBtn = $('#shotBtn'), stopBtn = $('#stopBtn');
  const retakeBtn = $('#retakeBtn'), dlBtn = $('#dlBtn'), againBtn = $('#againBtn'), delBtn = $('#delBtn');
  const frameList = $('#frameList'), filterList = $('#filterList'), gallery = $('#gallery'), galleryCount = $('#galleryCount');

  const S = { stream: null, facing: 'user', mirror: true, frame: 'classic', filter: 'none', photos: [], activeId: null, status: 'idle', token: 0, seq: 0, canSwitch: false };

  // Deteksi dukungan ctx.filter secara fungsional
  const CTX_FILTER = (() => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 1;
      const x = c.getContext('2d'); if (!x || !('filter' in x)) return false;
      x.filter = 'invert(1)'; x.fillStyle = '#000'; x.fillRect(0, 0, 1, 1);
      return x.getImageData(0, 0, 1, 1).data[0] > 200;
    } catch { return false; }
  })();

  const isPortrait = () => matchMedia('(max-width: 759px)').matches;
  const outSize = () => (isPortrait() ? { w: 1080, h: 1440 } : { w: 1440, h: 1080 });

  function layoutStage() {
    stage.classList.toggle('is-portrait', isPortrait());
    const { w, h } = outSize();
    if (overlay.width !== w || overlay.height !== h) { overlay.width = w; overlay.height = h; }
    drawOverlay();
  }
  function drawOverlay() { octx.clearRect(0, 0, overlay.width, overlay.height); Frames.draw(octx, overlay.width, overlay.height, S.frame); }

  function setStatus(st) {
    S.status = st; root.dataset.state = st;
    camBtn.textContent = st === 'error' ? 'Try Again' : 'Activate Camera';
    camBtn.disabled = false; shotBtn.disabled = st === 'counting';
    shotBtn.textContent = st === 'counting' ? 'Get Ready…' : 'Take Photo';
    switchBtn.hidden = !S.canSwitch;
  }
  function showMsg(t) { msg.textContent = t; msg.classList.add('show'); }
  function hideMsg() { msg.classList.remove('show'); msg.textContent = ''; }
  function showCount(n) { countEl.innerHTML = n ? `<span>${n}</span>` : ''; }
  function doFlash() { flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go'); }

  /* ---- Kamera ---- */
  function stopStream() {
    if (S.stream) S.stream.getTracks().forEach(t => t.stop());
    S.stream = null; video.srcObject = null;
  }
  function explain(err) {
    switch (err && err.name) {
      case 'NotAllowedError': case 'PermissionDeniedError':
        return 'Izin kamera ditolak. Klik ikon gembok/kamera di address bar, izinkan kamera untuk situs ini, lalu tekan “Try Again”.';
      case 'NotFoundError': case 'DevicesNotFoundError': case 'OverconstrainedError':
        return 'Kamera tidak ditemukan di perangkat ini. Pastikan ada kamera yang terhubung, lalu tekan “Try Again”.';
      case 'NotReadableError': case 'TrackStartError':
        return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu tekan “Try Again”.';
      case 'SecurityError':
        return 'Akses kamera diblokir oleh keamanan browser. Buka situs lewat HTTPS atau http://localhost.';
      default:
        return 'Kamera tidak dapat diaktifkan. Coba muat ulang halaman atau gunakan browser lain.';
    }
  }
  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error'); showMsg('Browser ini tidak mendukung akses kamera, atau halaman tidak dibuka lewat HTTPS / localhost.'); return false;
    }
    camBtn.disabled = true; showMsg('Meminta izin kamera… Pilih “Allow / Izinkan” pada dialog browser.');
    try {
      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: S.facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false
      });
      S.stream = stream; video.srcObject = stream; await video.play();
      const fm = stream.getVideoTracks()[0].getSettings().facingMode;
      S.mirror = fm ? fm === 'user' : S.facing === 'user';
      video.classList.toggle('mirror', S.mirror);
      try { const devs = await navigator.mediaDevices.enumerateDevices(); S.canSwitch = devs.filter(d => d.kind === 'videoinput').length > 1; } catch { S.canSwitch = false; }
      hideMsg(); setStatus('live'); return true;
    } catch (err) {
      console.warn('Camera error:', err);
      stopStream(); setStatus('error'); showMsg(explain(err)); return false;
    }
  }
  async function switchCamera() {
    const prev = S.facing;
    S.facing = prev === 'user' ? 'environment' : 'user';
    const ok = await startCamera();
    if (!ok) {
      S.facing = prev;
      if (await startCamera()) Toast.show('Kamera tidak dapat diganti pada perangkat ini.');
    }
  }
  function turnOff() { S.token++; stopStream(); showCount(null); hideMsg(); setStatus('idle'); }

  /* ---- Render foto (Canvas) ---- */
  function drawCover(ctx, src, sw, sh, dw, dh) {
    const sr = sw / sh, dr = dw / dh; let sx, sy, sW, sH;
    if (sr > dr) { sH = sh; sW = sh * dr; sx = (sw - sW) / 2; sy = 0; } else { sW = sw; sH = sw / dr; sx = 0; sy = (sh - sH) / 2; }
    ctx_draw(ctx, src, sx, sy, sW, sH, dw, dh);
  }
  function ctx_draw(ctx, src, sx, sy, sW, sH, dw, dh) { ctx.drawImage(src, sx, sy, sW, sH, 0, 0, dw, dh); }

  function render() {
    return new Promise((resolve, reject) => {
      const { w, h } = outSize(), c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'), f = Filters.get(S.filter);
      ctx.save();
      if (S.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      if (CTX_FILTER && f.css) ctx.filter = f.css;
      drawCover(ctx, video, video.videoWidth, video.videoHeight, w, h);
      ctx.restore();
      if (!CTX_FILTER && f.css) { const id = ctx.getImageData(0, 0, w, h); Filters.pixels(id.data, f.adj); ctx.putImageData(id, 0, 0); }
      if (f.overlay) f.overlay(ctx, w, h);
      Frames.draw(ctx, w, h, S.frame);
      c.toBlob(blob => {
        if (!blob) return reject(new Error('toBlob gagal'));
        resolve({ id: ++S.seq, blob, url: URL.createObjectURL(blob), w, h });
      }, 'image/png');
    });
  }

  async function takePhoto() {
    if (S.status !== 'live') return;
    if (!video.videoWidth) { Toast.show('Kamera belum siap, coba lagi sebentar.'); return; }
    const my = ++S.token; setStatus('counting');
    for (let n = 3; n >= 1; n--) { showCount(n); await sleep(1000); if (my !== S.token) return; }
    showCount(null);
    const pending = render();           // frame diambil seketika (sinkron) sebelum flash
    doFlash();
    try {
      const photo = await pending;
      if (my !== S.token) { URL.revokeObjectURL(photo.url); return; }
      S.photos.push(photo); view(photo.id);
      FX.burst(innerWidth / 2, innerHeight * 0.55, 80);
    } catch (e) {
      console.error(e); Toast.show('Gagal memproses foto. Silakan coba lagi.'); setStatus('live');
    }
  }

  /* ---- Review, galeri, unduh ---- */
  function view(id) {
    const p = S.photos.find(x => x.id === id); if (!p) return;
    S.activeId = id; resultImg.src = p.url; setStatus('review'); renderGallery();
  }
  function goLive() {
    S.activeId = null; resultImg.removeAttribute('src');
    setStatus(S.stream ? 'live' : 'idle'); renderGallery();
  }
  function removePhoto(id) {
    const i = S.photos.findIndex(x => x.id === id); if (i < 0) return;
    URL.revokeObjectURL(S.photos[i].url); S.photos.splice(i, 1);
    if (S.activeId === id) goLive(); else renderGallery();
  }
  function download(p) {
    if (!p) return;
    const a = document.createElement('a'); a.href = p.url; a.download = CONFIG.downloadName;
    document.body.appendChild(a); a.click(); a.remove();
    Toast.show('Foto diunduh sebagai ' + CONFIG.downloadName);
  }
  function renderGallery() {
    galleryCount.textContent = S.photos.length;
    if (!S.photos.length) { gallery.innerHTML = '<p class="empty">Belum ada foto. Foto yang kamu ambil akan muncul di sini.</p>'; return; }
    gallery.innerHTML = S.photos.map(p =>
      `<div class="g-item${p.id === S.activeId ? ' is-active' : ''}" data-id="${p.id}"><img src="${p.url}" alt="Foto ${p.id}"><button class="g-del" type="button" aria-label="Hapus foto ${p.id}">✕</button></div>`
    ).join('');
  }

  /* ---- Pilihan frame & filter ---- */
  function selectFrame(id) {
    S.frame = id; drawOverlay();
    $$('.thumb', frameList).forEach(b => { const on = b.dataset.id === id; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on)); });
  }
  function selectFilter(id) {
    S.filter = id; video.style.filter = Filters.get(id).css || 'none';
    $$('.chip', filterList).forEach(b => { const on = b.dataset.id === id; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on)); });
  }
  function buildPickers() {
    Frames.list.forEach(f => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'thumb'; b.dataset.id = f.id; b.setAttribute('role', 'radio');
      b.innerHTML = `<canvas width="200" height="150"></canvas><span>${f.name}</span>`;
      const c = $('canvas', b).getContext('2d');
      const bg = c.createLinearGradient(0, 0, 200, 150); bg.addColorStop(0, '#26304f'); bg.addColorStop(1, '#0d1226');
      c.fillStyle = bg; c.fillRect(0, 0, 200, 150);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(100, 66, 24, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(100, 130, 44, 34, 0, Math.PI, 0); c.fill();
      Frames.draw(c, 200, 150, f.id);
      b.addEventListener('click', () => selectFrame(f.id));
      frameList.appendChild(b);
    });
    Filters.list.forEach(f => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.id = f.id; b.setAttribute('role', 'radio');
      b.innerHTML = `<i style="background:${f.swatch}"></i>${f.name}`;
      b.addEventListener('click', () => selectFilter(f.id));
      filterList.appendChild(b);
    });
  }

  return {
    init() {
      buildPickers(); layoutStage(); selectFrame(S.frame); selectFilter(S.filter); renderGallery(); setStatus('idle');
      let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layoutStage, 150); });
      camBtn.addEventListener('click', startCamera);
      switchBtn.addEventListener('click', switchCamera);
      stopBtn.addEventListener('click', turnOff);
      shotBtn.addEventListener('click', takePhoto);
      retakeBtn.addEventListener('click', () => { const id = S.activeId; if (id) removePhoto(id); else goLive(); });
      againBtn.addEventListener('click', goLive);
      delBtn.addEventListener('click', () => S.activeId && removePhoto(S.activeId));
      dlBtn.addEventListener('click', () => { download(S.photos.find(p => p.id === S.activeId)); FX.burstAt(dlBtn, 60); });
      gallery.addEventListener('click', e => {
        const item = e.target.closest('.g-item'); if (!item) return;
        const id = +item.dataset.id;
        if (e.target.closest('.g-del')) removePhoto(id);
        else if (S.status !== 'counting') view(id);
      });
      // Pastikan kamera & URL dibersihkan saat tab ditutup
      addEventListener('pagehide', () => { stopStream(); S.photos.forEach(p => URL.revokeObjectURL(p.url)); });
    },
    enter() { layoutStage(); },
    /** Dipanggil saat meninggalkan halaman photo booth: matikan kamera & batalkan countdown. */
    stop() {
      S.token++; stopStream(); showCount(null); hideMsg();
      S.activeId = null; resultImg.removeAttribute('src'); S.canSwitch = false;
      setStatus('idle'); renderGallery();
    }
  };
})();

/* ------------------------------------------------------------
   12. INIT
   ------------------------------------------------------------ */
function init() {
  Snow.init();
  FX.init();
  Music.init();
  buildSleigh();
  makeStars($('#starsJourney'), 80);
  Intro.init();
  Greeting.init();
  Wishes.init();
  Booth.init();

  // Tombol kembali ke halaman sebelumnya
  $('#backBtn').addEventListener('click', () => {
    const prev = { greeting: 'intro', booth: 'greeting' }[Pages.current];
    if (prev) Pages.fade(prev);
  });

  Intro.run();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

})();
