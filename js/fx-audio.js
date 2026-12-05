"use strict";
/* =====================================================================
   FX: floating numbers, toasts, sound
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const fmt = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
function fx(text, x, y, cls = "") {
  const el = document.createElement("div");
  el.className = "fx " + cls;
  el.textContent = text;
  el.style.left = x + "px";
  el.style.top = y + "px";
  $("#fx").appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}
function fxEl(el, text, cls) {
  const r = el?.getBoundingClientRect();
  if (r && r.width) fx(text, r.left + r.width / 2, r.top, cls);
  else fx(text, innerWidth / 2, 140, cls);
}
function fxScene(text, cls) {
  const r = $("#scene").getBoundingClientRect();
  if (r.width) fx(text, r.left + r.width * (0.45 + Math.random() * 0.4), r.top + r.height * 0.5, cls);
  else fx(text, innerWidth / 2, 140, cls);
}
function toast(key, title = "toast.sms", icon = "📱", vars = {}) {
  if (!S.notify) return;
  const box = $("#toasts");
  while (box.children.length >= 2) box.firstChild.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.title = t(title);
  el.innerHTML = `<div class="ph">${icon}</div><div>${t(key, vars)}</div>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
/* chiptune loop: bass + arpeggio + drums, scheduled ahead on the Web Audio clock; opt-in, off by default */
const Music = {
  on: false,
  i: 0,
  next: 0,
  timer: 0,
  nb: null,
  CH: [
    [57, 60, 64],
    [53, 57, 60],
    [48, 52, 55],
    [55, 59, 62],
  ],
  mtof: (n) => 440 * Math.pow(2, (n - 69) / 12),
  start() {
    if (this.on) return;
    try {
      ac ??= new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
    } catch (e) {
      return;
    }
    this.on = true;
    this.next = ac.currentTime + 0.1;
    this.i = 0;
    this.timer = setInterval(() => this.pump(), 100);
  },
  stop() {
    this.on = false;
    clearInterval(this.timer);
  },
  osc(type, f, t0, d, v) {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  },
  noise(t0, d, v, hp) {
    if (!this.nb) {
      this.nb = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
      const a = this.nb.getChannelData(0);
      for (let k = 0; k < a.length; k++) a[k] = Math.random() * 2 - 1;
    }
    const n = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    n.buffer = this.nb;
    f.type = "highpass";
    f.frequency.value = hp;
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
    n.connect(f).connect(g).connect(ac.destination);
    n.start(t0);
    n.stop(t0 + d);
  },
  play(i, t0) {
    const st = i % 16,
      ch = this.CH[(i >> 5) % 4],
      alt = (i >> 7) % 2;
    if (st % 4 === 0) this.osc("triangle", this.mtof(ch[0] - 12), t0, 0.26, 0.07);
    if (st % 2 === 0)
      this.osc(
        "square",
        this.mtof(ch[(st / 2 + alt) % 3] + (st % 8 === 6 && alt ? 24 : 12)),
        t0,
        0.16,
        0.018,
      );
    if (st % 8 === 0) this.osc("sine", 90, t0, 0.12, 0.09);
    if (st === 4 || st === 12) this.noise(t0, 0.12, 0.035, 1500);
    if (st % 2 === 1) this.noise(t0, 0.04, 0.012, 7000);
  },
  pump() {
    if (!this.on || !ac) return;
    if (this.next < ac.currentTime - 0.2) this.next = ac.currentTime + 0.05; // tab was in the background: don't burst-play
    while (this.next < ac.currentTime + 0.35) {
      this.play(this.i++, this.next);
      this.next += 60 / 112 / 4;
    }
  },
  sync() {
    S.music && S.sound ? this.start() : this.stop();
  },
};
addEventListener("pointerdown", () => {
  if (S.music && S.sound && !Music.on) Music.start();
});
const SND = {
  build: [
    [180, 0.05, 0],
    [240, 0.05, 0.08],
    [320, 0.05, 0.16],
    [520, 0.12, 0.24],
  ],
  tech: [
    [660, 0.08, 0],
    [880, 0.08, 0.08],
    [1320, 0.16, 0.16],
  ],
  hit: [[1040, 0.05, 0]],
  sms: [
    [1320, 0.08, 0],
    [1760, 0.1, 0.1],
  ],
  cash: [
    [880, 0.07, 0],
    [1320, 0.12, 0.08],
  ],
  err: [[170, 0.18, 0]],
};
let ac = null;
const ping = () => {
  if (S.notify) tone(SND.sms);
};
function tone(seq) {
  if (!S.sound) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    for (const [f, d, at] of seq) {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        s = ac.currentTime + at;
      o.type = "square";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.04, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + d);
      o.connect(g).connect(ac.destination);
      o.start(s);
      o.stop(s + d);
    }
  } catch (e) {}
}
