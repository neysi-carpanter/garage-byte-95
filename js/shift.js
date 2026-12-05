"use strict";
/* =====================================================================
   FACTORY MINI-GAME
   ===================================================================== */
const Shift = {
  run: null,
  prevSpeed: 0,
  bgc: null,
  rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  },
  /* static background: brick wall, night windows, pipes, lamps, floor with hazard stripe (drawn once, cached) */
  bg(W) {
    if (this.bgc && this.bgc.width === W) return this.bgc;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = 240;
    const g = c.getContext("2d");
    let k = g.createLinearGradient(0, 0, 0, 90);
    k.addColorStop(0, "#161d2b");
    k.addColorStop(1, "#0f1420");
    g.fillStyle = k;
    g.fillRect(0, 0, W, 240);
    g.strokeStyle = "#1c2535";
    g.lineWidth = 1;
    for (let y = 18, r = 0; y < 90; y += 14, r++) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      for (let x = (r % 2) * 22; x < W; x += 44) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 14);
        g.stroke();
      }
    }
    for (const x of [90, 400, 710]) {
      // windows with a night sky and a city skyline
      const sky = g.createLinearGradient(0, 24, 0, 70);
      sky.addColorStop(0, "#0b1a3a");
      sky.addColorStop(1, "#27406b");
      g.fillStyle = "#2a3348";
      g.fillRect(x - 4, 20, 128, 56);
      g.fillStyle = sky;
      g.fillRect(x, 24, 120, 48);
      g.fillStyle = "#101a30";
      for (let i = 0; i < 9; i++) {
        const h = 10 + ((i * 7) % 22);
        g.fillRect(x + i * 13, 72 - h, 11, h);
      }
      g.fillStyle = "#ffe08a";
      for (let i = 0; i < 14; i++) g.fillRect(x + 3 + ((i * 37) % 110), 52 + ((i * 11) % 18), 2, 2);
      g.fillStyle = "#dfe8ff";
      g.fillRect(x + 96, 30, 3, 3);
      g.fillStyle = "#2a3348";
      g.fillRect(x + 58, 24, 4, 48);
    }
    g.fillStyle = "#2b3548";
    g.fillRect(0, 6, W, 9);
    g.fillStyle = "#3a4660";
    g.fillRect(0, 6, W, 2);
    for (let x = 30; x < W; x += 110) {
      g.fillStyle = "#566480";
      g.fillRect(x, 4, 6, 13);
    }
    for (const x of [250, 560, 870]) {
      // hanging lamps and their light
      g.strokeStyle = "#3a4660";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, 15);
      g.lineTo(x, 44);
      g.stroke();
      g.fillStyle = "#ffb454";
      g.beginPath();
      g.moveTo(x - 16, 56);
      g.lineTo(x - 7, 44);
      g.lineTo(x + 7, 44);
      g.lineTo(x + 16, 56);
      g.closePath();
      g.fill();
      const gl = g.createRadialGradient(x, 58, 2, x, 112, 120);
      gl.addColorStop(0, "rgba(255,200,110,.30)");
      gl.addColorStop(1, "rgba(255,200,110,0)");
      g.fillStyle = gl;
      g.beginPath();
      g.moveTo(x - 14, 56);
      g.lineTo(x + 14, 56);
      g.lineTo(x + 130, 200);
      g.lineTo(x - 130, 200);
      g.closePath();
      g.fill();
    }
    k = g.createLinearGradient(0, 196, 0, 240);
    k.addColorStop(0, "#1a2030");
    k.addColorStop(1, "#0b0e15");
    g.fillStyle = k;
    g.fillRect(0, 196, W, 44);
    g.save();
    g.beginPath();
    g.rect(0, 200, W, 7);
    g.clip();
    g.fillStyle = "#e8c25a";
    g.fillRect(0, 200, W, 7);
    g.fillStyle = "#14171f";
    for (let x = -10; x < W; x += 24) {
      g.beginPath();
      g.moveTo(x, 207);
      g.lineTo(x + 7, 200);
      g.lineTo(x + 19, 200);
      g.lineTo(x + 12, 207);
      g.closePath();
      g.fill();
    }
    g.restore();
    return (this.bgc = c);
  },
  /* one assembled board on the belt: good = green PCB with chip and gold edge, bad = scorched and cracked */
  item(g, i, tm) {
    const { x, y } = i,
      s = i.s || 0;
    g.save();
    g.translate(x, y);
    g.fillStyle = "rgba(0,0,0,.35)";
    g.beginPath();
    g.ellipse(27, 38, 26, 4, 0, 0, 6.3);
    g.fill();
    this.rr(g, 0, 0, 54, 34, 4);
    g.fillStyle = i.good ? "#1f8a4c" : "#5a3a2a";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = i.good ? "#0b3d22" : "#2a1a12";
    g.stroke();
    g.fillStyle = i.good ? "#e8c25a" : "#8a6a3a";
    for (let k = 0; k < 9; k++) g.fillRect(5 + k * 5, 30, 3, 4);
    g.strokeStyle = i.good ? "#9fe3b4" : "#b08a6a";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(5, 8);
    g.lineTo(20, 8);
    g.lineTo(20, 20);
    g.lineTo(34, 20);
    g.moveTo(5, 16);
    g.lineTo(12, 16);
    g.moveTo(40, 6);
    g.lineTo(40, 14);
    g.lineTo(49, 14);
    g.stroke();
    g.fillStyle = "#1d222c";
    g.fillRect(24 + s * 4, 6, 16, 12);
    g.fillStyle = "#c9d2e3";
    for (let k = 0; k < 4; k++) {
      g.fillRect(26 + s * 4 + k * 3.5, 4, 1.5, 2);
      g.fillRect(26 + s * 4 + k * 3.5, 18, 1.5, 2);
    }
    g.fillStyle = i.good ? "#e8c25a" : "#3a2a20";
    g.beginPath();
    g.arc(10, 24, 3, 0, 6.3);
    g.fill();
    g.beginPath();
    g.arc(18, 25, 2.2, 0, 6.3);
    g.fill();
    if (i.good) {
      g.fillStyle = "#5be3a1";
      g.globalAlpha = 0.55 + 0.45 * Math.sin(tm * 6 + s * 9);
      g.fillRect(46, 24, 4, 4);
      g.globalAlpha = 1;
    } else {
      g.strokeStyle = "#ff6b6b";
      g.lineWidth = 3;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(14, 6);
      g.lineTo(40, 28);
      g.moveTo(40, 6);
      g.lineTo(14, 28);
      g.stroke();
      g.strokeStyle = "#0008";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(8, 2);
      g.lineTo(14, 12);
      g.lineTo(9, 20);
      g.lineTo(16, 32);
      g.stroke();
      for (let k = 0; k < 3; k++) {
        const a = (tm * 0.9 + k / 3 + s) % 1;
        g.fillStyle = `rgba(160,160,170,${0.35 * (1 - a)})`;
        g.beginPath();
        g.arc(28 + Math.sin(a * 7 + k) * 6, -4 - a * 22, 3 + a * 6, 0, 6.3);
        g.fill();
      }
    }
    g.restore();
  },
  board(g, W, items, tm, speed) {
    g.drawImage(this.bg(W), 0, 0);
    const a = Math.sin(tm * 1.6) * 0.5; // ceiling robot arm, only decor
    g.save();
    g.translate(660, 18);
    g.strokeStyle = "#566480";
    g.lineWidth = 7;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 0);
    const x1 = Math.sin(a) * 38,
      y1 = 38 * Math.cos(a);
    g.lineTo(x1, y1);
    g.stroke();
    g.strokeStyle = "#7a88a3";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x1, y1);
    const x2 = x1 + Math.sin(a * 1.7 + 0.8) * 30,
      y2 = y1 + 30 * Math.cos(a * 1.7 + 0.8) * 0.6 + 10;
    g.lineTo(x2, y2);
    g.stroke();
    g.fillStyle = "#ffb454";
    g.beginPath();
    g.arc(0, 0, 6, 0, 6.3);
    g.fill();
    g.beginPath();
    g.arc(x1, y1, 4, 0, 6.3);
    g.fill();
    g.strokeStyle = "#c9d2e3";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x2 - 5, y2 + 6);
    g.lineTo(x2, y2);
    g.lineTo(x2 + 5, y2 + 6);
    g.stroke();
    g.restore();
    const off = (tm * 150 * speed) % 40; // belt: surface, moving chevrons, side rail with turning rollers, legs
    let k = g.createLinearGradient(0, 90, 0, 184);
    k.addColorStop(0, "#2a3348");
    k.addColorStop(1, "#1b2232");
    g.fillStyle = k;
    g.fillRect(0, 90, W, 94);
    g.strokeStyle = "#35415c";
    g.lineWidth = 2;
    for (let x = -40 + off; x < W; x += 40) {
      g.beginPath();
      g.moveTo(x, 94);
      g.lineTo(x + 10, 137);
      g.lineTo(x, 180);
      g.stroke();
    }
    g.fillStyle = "#3a4660";
    g.fillRect(0, 84, W, 6);
    g.fillRect(0, 184, W, 7);
    g.fillStyle = "#566480";
    g.fillRect(0, 84, W, 1.5);
    for (let x = 12; x < W; x += 36) {
      g.fillStyle = "#0e121b";
      g.beginPath();
      g.arc(x, 188, 5, 0, 6.3);
      g.fill();
      g.strokeStyle = "#7a88a3";
      g.lineWidth = 1.5;
      const r = tm * 8 * speed + x;
      g.beginPath();
      g.moveTo(x + Math.cos(r) * 4, 188 + Math.sin(r) * 4);
      g.lineTo(x - Math.cos(r) * 4, 188 - Math.sin(r) * 4);
      g.stroke();
    }
    g.fillStyle = "#2a3348";
    for (let x = 60; x < W; x += 240) g.fillRect(x, 191, 10, 12);
    for (const i of items) this.item(g, i, tm);
  },
  hud(g, W, tm, d, hits, miss, streak) {
    g.fillStyle = "rgba(10,13,19,.82)";
    this.rr(g, 14, 12, W - 28, 30, 15);
    g.fill();
    g.fillStyle = "#252e42";
    this.rr(g, 24, 22, W - 150, 10, 5);
    g.fill();
    const f = Math.max(0, 1 - tm / d.duration),
      kc = g.createLinearGradient(24, 0, W - 126, 0);
    kc.addColorStop(0, "#ffb454");
    kc.addColorStop(1, f < 0.25 ? "#ff6b6b" : "#ffd98a");
    g.fillStyle = kc;
    this.rr(g, 24, 22, Math.max(6, (W - 150) * f), 10, 5);
    g.fill();
    g.fillStyle = "#d8e0ee";
    g.font = "700 16px ui-monospace,monospace";
    g.textAlign = "right";
    g.fillText(Math.max(0, d.duration - tm).toFixed(1) + "s", W - 26, 33);
    g.textAlign = "left";
    g.fillStyle = "rgba(10,13,19,.82)";
    this.rr(g, 14, 204, W - 28, 28, 14);
    g.fill();
    g.font = "700 15px ui-monospace,monospace";
    g.fillStyle = "#5be3a1";
    g.fillText(`${t("f.hits")}: ${hits}`, 28, 223);
    g.fillStyle = "#ff8a8a";
    g.fillText(`${t("f.miss")}: ${miss}`, 190, 223);
    g.fillStyle = "#ffb454";
    g.textAlign = "right";
    g.fillText(`≈ ${fmt(Math.max(8, d.base + hits * d.perHit - miss * 2))}`, W - 28, 223);
    g.textAlign = "left";
    if (streak >= 3) {
      g.fillStyle = "#ffd98a";
      g.font = `700 ${18 + Math.min(10, streak)}px ui-monospace,monospace`;
      g.textAlign = "center";
      g.fillText("🔥 ×" + streak, W / 2, 226);
      g.textAlign = "left";
    }
  },
  idle() {
    const cv = $("#fCanvas");
    if (!cv || this.run) return;
    const g = cv.getContext("2d"),
      l = S.lastShift,
      W = cv.width;
    this.board(
      g,
      W,
      [
        { x: 80, y: 98, good: true, s: 0.2 },
        { x: 300, y: 142, good: false, s: 0.6 },
        { x: 520, y: 98, good: true, s: 0.9 },
        { x: 740, y: 142, good: true, s: 0.4 },
      ],
      0,
      1,
    );
    g.fillStyle = "rgba(10,13,19,.84)";
    this.rr(g, 150, 34, W - 300, 168, 14);
    g.fill();
    g.strokeStyle = "#ffb454";
    g.lineWidth = 1.5;
    this.rr(g, 150, 34, W - 300, 168, 14);
    g.stroke();
    g.textAlign = "center";
    if (l) {
      g.fillStyle = "#5be3a1";
      g.font = "700 46px ui-monospace,monospace";
      g.fillText("+" + fmt(l.pay), W / 2, 105);
      g.fillStyle = "#d8e0ee";
      g.font = "16px ui-monospace,monospace";
      g.fillText(`${fmt(l.base)} + ${l.hits}×${fmt(l.perHit)} − ${l.miss}×$2`, W / 2, 140);
      g.fillStyle = "#7a88a3";
      g.fillText(`${t("f.result")} · ${t("st.energy")} −${l.energy}`, W / 2, 170);
    } else {
      g.fillStyle = "#ffb454";
      g.font = "700 24px ui-monospace,monospace";
      g.fillText(t("f.title").toUpperCase(), W / 2, 105);
      g.fillStyle = "#d8e0ee";
      g.font = "15px system-ui,sans-serif";
      g.fillText(t("f.idle"), W / 2, 142);
    }
    g.textAlign = "left";
  },
  start(id) {
    const d = SHIFTS.find((s) => s.id === id),
      cv = $("#fCanvas");
    if (this.run || !cv || S.energy < d.energy) return;
    S.energy -= d.energy;
    this.prevSpeed = S.speed;
    setSpeed(0);
    updateStatus();
    const r = (this.run = {
      d,
      cv,
      g: cv.getContext("2d"),
      items: [],
      p: [],
      t: 0,
      hits: 0,
      miss: 0,
      streak: 0,
      spawn: 0,
      last: performance.now(),
      raf: 0,
    });
    cv.onpointerdown = (e) => this.click(e);
    const loop = (now) => {
      if (!this.run) return;
      r.raf = requestAnimationFrame(loop);
      this.step(Math.max(0, Math.min(0.05, (now - r.last) / 1000)));
      r.last = now;
    };
    r.raf = requestAnimationFrame(loop);
  },
  step(dt) {
    const r = this.run,
      { d } = r;
    r.t += dt;
    r.spawn -= dt;
    if (r.spawn <= 0) {
      r.spawn = 0.55 / d.speed;
      r.items.push({
        x: -60,
        y: Math.random() < 0.5 ? 98 : 142,
        v: (150 + Math.random() * 50) * d.speed,
        good: Math.random() > 0.3,
        s: Math.random(),
      });
    }
    r.items.forEach((i) => {
      i.x += i.v * dt;
    });
    r.items = r.items.filter((i) => i.x < 1000);
    r.p.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
      p.l -= dt;
    });
    r.p = r.p.filter((p) => p.l > 0);
    this.draw();
    if (r.t >= d.duration) this.finish();
  },
  burst(r, x, y, good) {
    for (let k = 0; k < (good ? 14 : 9); k++) {
      const a = Math.random() * 6.3,
        v = 40 + Math.random() * 120;
      r.p.push(
        good
          ? {
              x,
              y,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v - 40,
              g: 260,
              l: 0.5 + Math.random() * 0.3,
              m: 0.8,
              c: Math.random() < 0.5 ? "#ffd98a" : "#5be3a1",
              sz: 2.5,
            }
          : {
              x,
              y,
              vx: Math.cos(a) * v * 0.5,
              vy: -30 - Math.random() * 60,
              g: -20,
              l: 0.6 + Math.random() * 0.3,
              m: 0.8,
              c: Math.random() < 0.5 ? "#ff6b6b" : "#8a8f9c",
              sz: 4,
            },
      );
    }
    r.p.push({ x, y, vx: 0, vy: 0, l: 0.3, m: 0.3, ring: true, c: good ? "#5be3a1" : "#ff6b6b" });
  },
  click(e) {
    const r = this.run;
    if (!r) return;
    const b = r.cv.getBoundingClientRect(),
      x = ((e.clientX - b.left) * r.cv.width) / b.width,
      y = ((e.clientY - b.top) * r.cv.height) / b.height;
    const i = r.items.findLast((i) => x >= i.x && x <= i.x + 54 && y >= i.y && y <= i.y + 34);
    if (!i) return;
    r.items.splice(r.items.indexOf(i), 1);
    this.burst(r, i.x + 27, i.y + 17, i.good);
    if (i.good) {
      r.hits++;
      r.streak++;
      fx("+" + fmt(r.d.perHit), e.clientX, e.clientY, "gain");
      tone(r.streak >= 3 ? [[1040 + Math.min(r.streak, 10) * 60, 0.07, 0]] : SND.hit);
    } else {
      r.miss++;
      r.streak = 0;
      fx("−$2", e.clientX, e.clientY, "loss");
      tone(SND.err);
    }
  },
  draw() {
    const { g, items, t: tm, hits, miss, streak, d, cv, p } = this.run,
      W = cv.width;
    this.board(g, W, items, tm, d.speed);
    for (const q of p) {
      const a = Math.max(0, q.l / q.m);
      if (q.ring) {
        g.strokeStyle = q.c;
        g.globalAlpha = a;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(q.x, q.y, 10 + (1 - a) * 34, 0, 6.3);
        g.stroke();
      } else {
        g.fillStyle = q.c;
        g.globalAlpha = a;
        g.beginPath();
        g.arc(q.x, q.y, q.sz * (q.g < 0 ? 1.8 - a : 1), 0, 6.3);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    this.hud(g, W, tm, d, hits, miss, streak);
  },
  finish() {
    const r = this.run;
    cancelAnimationFrame(r.raf);
    this.run = null;
    const { d, hits, miss } = r,
      pay = Math.round(Math.max(8, d.base + hits * d.perHit - miss * 2));
    S.balance += pay;
    S.earned += pay;
    S.lastShift = { id: d.id, base: d.base, perHit: d.perHit, hits, miss, pay, energy: d.energy };
    pushLog("log.shift", { shiftId: d.id, v: "+" + fmt(pay) });
    const b = r.cv.getBoundingClientRect();
    fx("+" + fmt(pay), b.left + b.width / 2, b.top + b.height / 2, "gain");
    tone(SND.cash);
    advanceDay();
    setSpeed(this.prevSpeed);
    renderView();
  },
};
