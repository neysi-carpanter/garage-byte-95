"use strict";
/* =====================================================================
   SCENE (garage / storefront canvas)
   ===================================================================== */
const Scene = {
  W: 960,
  H: 280,
  walkers: [],
  raf: 0,
  last: 0,
  on: false,
  init() {
    this.cv = $("#scene");
    this.g = this.cv.getContext("2d");
  },
  show(v) {
    $("#sceneWrap").hidden = !v;
    if (v && !this.on) {
      this.on = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame((n) => this.frame(n));
    } else if (!v) {
      this.on = false;
      cancelAnimationFrame(this.raf);
    }
  },
  spawn(buyer) {
    const gar = S.location === "garage",
      dir = buyer ? 1 : Math.random() < 0.5 ? 1 : -1;
    const x0 = gar ? 600 : -20,
      x1 = gar ? 920 : this.W + 20;
    this.walkers.push({
      x: dir > 0 ? x0 : x1,
      dir,
      sp: buyer ? 90 : 35 + Math.random() * 45,
      col: PEOPLE[(Math.random() * PEOPLE.length) | 0],
      ph: Math.random() * 6,
      buyer,
      stop: buyer ? (gar ? 680 + Math.random() * 160 : 260 + Math.random() * 320) : 0,
      wait: 0,
      bag: false,
    });
  },
  sale() {
    this.spawn(true);
  },
  frame(now) {
    if (!this.on) return;
    this.raf = requestAnimationFrame((n) => this.frame(n));
    if (now - this.last < 45) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.draw(now / 1000);
  },
  update(dt) {
    const gar = S.location === "garage";
    if (Math.random() < (0.1 + LOC(S.location).traffic / 90) * dt) this.spawn(false);
    for (const w of this.walkers) {
      if (w.buyer && !w.bag && w.x >= w.stop) {
        w.wait += dt;
        if (w.wait > 0.9) w.bag = true;
        continue;
      }
      w.x += w.dir * w.sp * dt;
      w.ph += dt * 7;
    }
    const lo = gar ? 590 : -30,
      hi = gar ? 930 : this.W + 30;
    this.walkers = this.walkers.filter((w) => w.x > lo && w.x < hi);
  },
  draw(T) {
    const g = this.g,
      { W, H } = this,
      gar = S.location === "garage";
    const R = (c, x, y, w, h) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    g.clearRect(0, 0, W, H);
    gar ? this.garage(g, T, R) : this.store(g, T, R);
    g.save();
    if (gar) {
      g.beginPath();
      g.rect(600, 30, 320, 170);
      g.clip();
    }
    const gy = gar ? 192 : 236;
    for (const w of this.walkers) {
      const sw = Math.sin(w.ph) * 4;
      g.fillStyle = "rgba(0,0,0,.3)";
      g.beginPath();
      g.ellipse(w.x, gy + 1, 8, 2.2, 0, 0, 6.3);
      g.fill();
      g.strokeStyle = "#2a2f3a";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(w.x - 2, gy - 12);
      g.lineTo(w.x - 2 + sw, gy);
      g.moveTo(w.x + 2, gy - 12);
      g.lineTo(w.x + 2 - sw, gy);
      g.stroke();
      g.fillStyle = w.col;
      g.beginPath();
      g.roundRect(w.x - 5.5, gy - 28, 11, 17, 3);
      g.fill();
      g.strokeStyle = w.col;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(w.x, gy - 25);
      g.lineTo(w.x - sw * 0.8, gy - 15);
      g.stroke();
      g.fillStyle = "#e5c3a0";
      g.beginPath();
      g.arc(w.x, gy - 32, 4.5, 0, 6.3);
      g.fill();
      g.fillStyle = ["#2a2118", "#6b4a2a", "#c9a063", "#1a1a1f"][((w.ph * 10) | 0) % 4];
      g.beginPath();
      g.arc(w.x, gy - 33.5, 4.6, Math.PI, 0);
      g.fill();
      if (w.bag) {
        R("#ffb454", w.x + 5, gy - 18, 8, 10);
        g.strokeStyle = "#7a4d12";
        g.lineWidth = 1;
        g.beginPath();
        g.arc(w.x + 9, gy - 18, 3, Math.PI, 0);
        g.stroke();
      }
    }
    g.restore();
  },
  img(key, markup) {
    return ((this.imgs ??= {})[key] ??= Object.assign(new Image(), {
      src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup),
    }));
  },
  put(g, key, markup, x, y, w, h, a = 1) {
    const i = this.img(key, markup);
    if (i.complete && i.naturalWidth) {
      g.globalAlpha = a;
      g.drawImage(i, x, y, w, h);
      g.globalAlpha = 1;
    }
  },
  person(g, x, y, col, T, work) {
    const bob = work ? Math.sin(T * 5 + x) * 3 : 0;
    g.fillStyle = "rgba(0,0,0,.3)";
    g.beginPath();
    g.ellipse(x, y + 1, 16, 3.5, 0, 0, 6.3);
    g.fill();
    g.fillStyle = col;
    g.fillRect(x - 12, y - 44, 24, 44);
    g.fillStyle = "rgba(0,0,0,.18)";
    g.fillRect(x + 4, y - 44, 8, 44);
    g.fillStyle = "rgba(255,255,255,.1)";
    g.fillRect(x - 12, y - 44, 5, 44);
    g.fillStyle = "#e5c3a0";
    g.beginPath();
    g.arc(x, y - 54, 9, 0, 6.3);
    g.fill();
    g.fillStyle = "#2a2118";
    g.fillRect(x - 9, y - 64, 18, 6);
    g.strokeStyle = col;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x + 10, y - 38);
    g.lineTo(x + 22, y - 18 + bob);
    g.stroke();
  },
  bubble(g, text, x, y, w, tx, ty) {
    g.font = "12px system-ui,sans-serif";
    const lines = [];
    let cur = "";
    for (const wd of text.split(" ")) {
      const next = cur ? cur + " " + wd : wd;
      if (cur && g.measureText(next).width > w - 16) {
        lines.push(cur);
        cur = wd;
      } else cur = next;
    }
    lines.push(cur);
    const h = lines.length * 15 + 12;
    g.fillStyle = "#f4efe3";
    g.beginPath();
    g.roundRect(x, y, w, h, 8);
    g.fill();
    g.beginPath();
    g.moveTo(tx - 6, y + h);
    g.lineTo(tx + 6, y + h);
    g.lineTo(tx, ty);
    g.fill();
    g.fillStyle = "#1a1205";
    lines.forEach((l, i) => g.fillText(l, x + 8, y + 18 + i * 15));
  },
  garage(g, T, R) {
    const { W } = this;
    R("#171d2b", 0, 0, W, 200);
    g.strokeStyle = "#1f283a";
    g.lineWidth = 1;
    for (let y = 20; y < 200; y += 20) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    const sky = g.createLinearGradient(0, 30, 0, 200);
    sky.addColorStop(0, "#27365a");
    sky.addColorStop(1, "#c98a58");
    g.fillStyle = sky;
    g.fillRect(600, 30, 320, 170);
    R("#2a2f3a", 600, 190, 320, 10);
    g.save();
    g.beginPath();
    g.rect(600, 30, 320, 160);
    g.clip();
    g.fillStyle = "rgba(255,255,255,.22)";
    for (let i = 0; i < 3; i++) {
      const cx = 600 + ((T * (6 + i * 3) + i * 120) % 400) - 40,
        cy = 60 + i * 26;
      g.beginPath();
      g.ellipse(cx, cy, 34, 9, 0, 0, 6.3);
      g.ellipse(cx + 18, cy - 5, 22, 8, 0, 0, 6.3);
      g.fill();
    }
    const cx = 600 + ((T * 38) % 520) - 100;
    R("#6a3a3a", cx, 176, 44, 10);
    R("#8a4a4a", cx + 10, 168, 22, 9);
    R("#cfe6ff", cx + 13, 170, 7, 5);
    R("#cfe6ff", cx + 22, 170, 7, 5);
    g.fillStyle = "#111";
    g.beginPath();
    g.arc(cx + 10, 187, 4, 0, 6.3);
    g.arc(cx + 34, 187, 4, 0, 6.3);
    g.fill();
    g.restore();
    g.strokeStyle = "#3a455e";
    g.lineWidth = 6;
    g.strokeRect(600, 30, 320, 170);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(760, 30);
    g.lineTo(760, 200);
    g.moveTo(600, 110);
    g.lineTo(920, 110);
    g.stroke();
    R("#0d111a", 0, 200, W, 80);
    g.fillStyle = "rgba(255,255,255,.04)";
    for (let i = 0; i < 5; i++) R("rgba(255,255,255,.035)", 0, 210 + i * 14, W, 1);
    g.fillStyle = "rgba(0,0,0,.35)";
    g.beginPath();
    g.ellipse(180, 232, 70, 8, 0, 0, 6.3);
    g.fill();
    R("#222a3a", 470, 30, 70, 46);
    R("#10151f", 474, 34, 62, 38);
    g.strokeStyle = "#5be3a1";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(480, 62);
    for (let x = 0; x < 50; x += 5)
      g.lineTo(480 + x, 62 - Math.abs(Math.sin(x * 0.5 + 1)) * 14 * (x % 15 < 5 ? 1 : 0.5));
    g.stroke();
    g.fillStyle = "#ffb454";
    g.font = "700 7px monospace";
    g.fillText("486 DX", 478, 46);
    g.strokeStyle = "#566480";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(570, 50, 14, 0, 6.3);
    g.stroke();
    g.fillStyle = "#c9d2e3";
    g.beginPath();
    g.arc(570, 50, 14, 0, 6.3);
    g.fill();
    g.strokeStyle = "#10151f";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(570, 50);
    g.lineTo(570 + Math.sin(T * 0.2) * 8, 50 - Math.cos(T * 0.2) * 8);
    g.moveTo(570, 50);
    g.lineTo(574, 52);
    g.stroke();
    g.fillStyle = "#ffb454";
    g.font = "700 16px ui-monospace,monospace";
    g.fillText("GARAGE BYTE '95", 40, 40);
    R("#3a2e22", 50, 92, 340, 6);
    const sh = Object.values(S.models)
      .filter((m) => m.qty > 0)
      .slice(0, 9);
    if (sh.length)
      sh.forEach((m, i) => this.put(g, "sh" + m.sig, deviceIcon(m.bp, 40, m.cat), 56 + i * 38, 54, 36, 38));
    else for (let i = 0; i < 4; i++) R(i % 2 ? "#c9a063" : "#b58a4e", 60 + i * 26, 72, 22, 20);
    g.fillStyle = "rgba(255,200,120,.09)";
    g.beginPath();
    g.moveTo(190, 66);
    g.lineTo(70, 162);
    g.lineTo(340, 162);
    g.fill();
    this.person(g, 395, 160, "#4a7bd0", T, true);
    if (S.friend === "on") this.person(g, 265, 160, "#c46a6a", T, true);
    if (S.friend === "offered") this.person(g, 700, 192, "#c46a6a", T, false);
    R("#7a5230", 30, 160, 450, 12);
    R("#5a3b22", 44, 172, 10, 28);
    R("#5a3b22", 456, 172, 10, 28);
    R("rgba(255,255,255,.12)", 30, 160, 450, 2);
    R("#8a94a8", 420, 150, 6, 10);
    R("#c46a6a", 428, 152, 3, 8); // screwdriver
    R("#f4efe3", 36, 150, 12, 10);
    R("#c9a063", 36, 152, 12, 2);
    for (let i = 0; i < 2; i++) {
      const p = (T * 14 + i * 9) % 18;
      g.fillStyle = `rgba(230,230,240,${0.3 * (1 - p / 18)})`;
      g.beginPath();
      g.arc(42 + Math.sin(T * 2 + i) * 2, 146 - p, 2 + p / 9, 0, 6.3);
      g.fill();
    } // coffee
    for (let i = 0; i < 4; i++)
      R(
        "#5be3a1",
        436 + i * 6 - 90,
        154 - ((Math.abs(Math.sin(T * 6 + i * 1.7)) * 9) | 0),
        4,
        ((Math.abs(Math.sin(T * 6 + i * 1.7)) * 9) | 0) + 2,
      ); // radio equalizer
    const sw = Math.sin(T * 1.3) * 5;
    g.strokeStyle = "#3a455e";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(330, 0);
    g.lineTo(330 + sw, 24);
    g.stroke();
    g.fillStyle = "#ffd98a";
    g.beginPath();
    g.arc(330 + sw, 27, 5, 0, 6.3);
    g.fill();
    g.fillStyle = "#3a3f4b";
    g.beginPath();
    g.ellipse(520, 236, 22, 9 + Math.sin(T * 1.6) * 0.8, 0, 0, 6.3);
    g.fill();
    g.beginPath();
    g.arc(504, 230, 7, 0, 6.3);
    g.fill();
    g.beginPath();
    g.moveTo(500, 225);
    g.lineTo(497, 218);
    g.lineTo(505, 223);
    g.fill();
    g.fillStyle = "#e8c25a";
    g.fillRect(502, 228, 2, 1.5); // sleeping cat
    g.strokeStyle = "#8a94a8";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(110, 160);
    g.lineTo(140, 80);
    g.lineTo(190, 66);
    g.stroke();
    g.fillStyle = "#ffd98a";
    g.beginPath();
    g.moveTo(176, 62);
    g.lineTo(206, 66);
    g.lineTo(196, 78);
    g.lineTo(180, 74);
    g.fill();
    R("#1f8a4c", 292, 152, 60, 8);
    R("#e8c25a", 302, 150, 4, 2);
    R("#e8c25a", 334, 150, 4, 2);
    g.strokeStyle = "#8a94a8";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(392, 138);
    g.lineTo(330, 153);
    g.stroke();
    g.fillStyle = `rgba(255,${(100 + Math.sin(T * 4) * 40) | 0},60,1)`;
    g.beginPath();
    g.arc(326, 154, 3.2, 0, 6.3);
    g.fill();
    for (let i = 0; i < 3; i++) {
      const p = (T * 20 + i * 14) % 42;
      g.fillStyle = `rgba(200,200,210,${(1 - p / 42) * 0.3})`;
      g.beginPath();
      g.arc(326 + Math.sin(T * 2 + i) * 5, 148 - p, 3 + p / 14, 0, 6.3);
      g.fill();
    }
    let px = 48;
    for (const s of slots()) {
      const id = S.bp[s];
      if (!id || !S.inv[id]) continue;
      this.put(g, id, ICON[s](PART[id], 26), px, 133, 26, 26);
      g.fillStyle = "#ffb454";
      g.font = "700 9px ui-monospace,monospace";
      g.fillText("×" + S.inv[id], px + 3, 158);
      px += 30;
    }
    this.put(
      g,
      "dev" +
        slots()
          .map((s) => S.bp[s] || "-")
          .join("."),
      deviceIcon(S.bp, 60, S.cat),
      434,
      99,
      40,
      60,
      maxBuild() > 0 ? 1 : 0.3,
    );
    if (S.friend === "on") {
      const n = Math.floor(T / 10);
      this.bubble(
        g,
        t(n % 3 === 0 ? "fl.chat" + (1 + (((n / 3) | 0) % 3)) : friendLine()),
        235,
        6,
        280,
        265,
        100,
      );
    } else if (S.friend === "offered") this.bubble(g, t("fl.offer"), 610, 4, 300, 700, 120);
  },
  store(g, T, R) {
    const { W } = this,
      l = LOC(S.location);
    R("#0f1420", 0, 0, W, 215);
    R("#0b0e15", 0, 215, W, 65);
    const glass = g.createLinearGradient(0, 70, 0, 210);
    glass.addColorStop(0, "#1a2438");
    glass.addColorStop(1, "#101624");
    g.fillStyle = glass;
    g.fillRect(120, 70, 720, 140);
    for (let x = 100, i = 0; x < 860; x += 40, i++) R(i % 2 ? "#1b2133" : l.col, x, 40, 40, 30);
    g.fillStyle = l.col;
    g.font = "700 18px ui-monospace,monospace";
    g.textAlign = "center";
    g.fillText(t("loc." + l.id).toUpperCase(), W / 2, 28);
    g.textAlign = "left";
    if (l.id === "flagship")
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `rgba(92,200,255,${0.1 + 0.05 * Math.sin(T * 2 + i)})`;
        g.beginPath();
        g.arc(160 + i * 130, 80, 40, 0, 6.3);
        g.fill();
      }
    R("#3a2e22", 200, 170, 560, 40);
    R("#5a4430", 200, 166, 560, 6);
    for (let i = 0; i < 6; i++) R("rgba(255,255,255,.05)", 140 + i * 120, 8, 90, 3);
    for (let x = 0; x < W; x += 60) {
      g.strokeStyle = "#161c2a";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, 215);
      g.lineTo(x - 30, 280);
      g.stroke();
    }
    R("#3a4660", 136, 120, 688, 4);
    R("#3a4660", 136, 96, 688, 3);
    const ms = Object.values(S.models).filter((m) => m.listed > 0 || m.qty > 0);
    for (let i = 0, n = Math.min(14, totalListed() || ms.length); i < n; i++) {
      const m = ms[i % Math.max(1, ms.length)];
      if (m) this.put(g, "st" + m.sig, deviceIcon(m.bp, 44, m.cat), 214 + i * 36, 126, 34, 38);
    }
    R("#2a5a38", 862, 188, 10, 22);
    g.fillStyle = "#3f8a52";
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(
        867 + Math.sin(i * 1.7) * 8 + Math.sin(T + i) * 1.2,
        180 - i * 4,
        4,
        11,
        i * 0.6 - 1.2,
        0,
        6.3,
      );
      g.fill();
    }
    R("#5a3b22", 858, 206, 18, 12);
    R("#2b3342", 520, 150, 40, 18);
    R("#0f3b3a", 526, 153, 28, 8);
    R("#7a88a3", 524, 168, 32, 3);
    g.save();
    g.globalAlpha = 0.75 + 0.25 * Math.sin(T * 9) * (Math.sin(T * 0.7) > 0.9 ? 1 : 0.2);
    g.shadowColor = l.col;
    g.shadowBlur = 14;
    g.fillStyle = l.col;
    g.font = "700 18px ui-monospace,monospace";
    g.textAlign = "center";
    g.fillText(t("loc." + l.id).toUpperCase(), W / 2, 28);
    g.textAlign = "left";
    g.restore();
    if (S.staff === "seller") this.person(g, 782, 210, "#5be3a1", T, true);
    if (S.staff === "assembler") this.person(g, 170, 210, "#ffb454", T, true);
  },
};
