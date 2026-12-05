"use strict";
/* =====================================================================
   3D VIEWER (Three.js, loaded lazily from CDN, rendered on demand)
   ===================================================================== */
const Viewer = {
  CDN: "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
  DEF: { theta: 0.6, phi: 1.25, r: 8.6 },
  OFF: {
    front: [0, 0, 2.6],
    buttons: [0, -0.5, 1.9],
    screen: [0, 0.5, 1.9],
    chip: [0.7, 0, 1.2],
    memory: [-0.7, 0, 1.2],
    jack: [0.5, 0.5, 1],
    board: [0, 0, 0],
    battery: [0, 0, -1.1],
    back: [0, 0, -2.2],
  },
  cam: { theta: 0.6, phi: 1.25, r: 8.6 },
  goal: null,
  e: 0,
  eGoal: 0,
  sel: null,
  pick: undefined,
  key: "",
  parts: [],
  root: null,
  raf: 0,
  ready: null,
  r: null,

  curSig() {
    return this.pick === undefined ? (S.lastSig ?? "") : this.pick;
  },
  bp() {
    return S.models[this.curSig()]?.bp ?? S.bp;
  },
  load() {
    return (this.ready ??= new Promise((ok, fail) => {
      if (window.THREE) return ok();
      const sc = document.createElement("script");
      sc.src = this.CDN;
      sc.onload = ok;
      sc.onerror = () => {
        this.ready = null;
        sc.remove();
        fail(new Error("cdn"));
      };
      document.head.appendChild(sc);
    }));
  },

  async mount() {
    const stage = $("#labStage");
    if (!stage) return;
    if (!window.THREE)
      stage.innerHTML = `<div class="muted" style="padding:60px 20px;text-align:center">${t("l.loading")}</div>`;
    try {
      await this.load();
    } catch {
      stage.innerHTML = `<div style="padding:50px 20px;text-align:center"><p class="neg">${t("l.failed")}</p><button data-act="labRetry">${t("l.retry")}</button></div>`;
      return;
    }
    if (!stage.isConnected) return;
    this.init();
    stage.innerHTML = "";
    stage.appendChild(this.r.domElement);
    this.ro?.disconnect();
    this.ro = new ResizeObserver(() => this.resize(stage));
    this.ro.observe(stage);
    this.resize(stage);
    this.rebuild();
    this.sync();
    this.info();
    this.kick();
  },

  /* every box becomes a bevelled box (same 6 material groups, UVs rebuilt so textures stay undistorted) */
  rounded() {
    if (THREE.__rb) return;
    THREE.__rb = true;
    const Orig = THREE.BoxGeometry;
    THREE.BoxGeometry = class extends Orig {
      constructor(w = 1, h = 1, d = 1) {
        super(w, h, d, 3, 3, 3);
        const r = Math.min(0.05, Math.min(w, h, d) * 0.32);
        if (r < 0.004) return;
        const P = this.attributes.position,
          N = this.attributes.normal,
          U = this.attributes.uv,
          ix = w / 2 - r,
          iy = h / 2 - r,
          iz = d / 2 - r;
        const rm = (v, half, inner) => (Math.abs(Math.abs(v) - half) < 1e-6 ? v : Math.sign(v) * inner),
          cl = (v, m) => Math.max(-m, Math.min(m, v));
        for (let i = 0; i < P.count; i++) {
          const nx = N.getX(i),
            ny = N.getY(i),
            nz = N.getZ(i),
            x = rm(P.getX(i), w / 2, ix),
            y = rm(P.getY(i), h / 2, iy),
            z = rm(P.getZ(i), d / 2, iz);
          let u, v;
          if (nx > 0.5) {
            u = (-z + d / 2) / d;
            v = (y + h / 2) / h;
          } else if (nx < -0.5) {
            u = (z + d / 2) / d;
            v = (y + h / 2) / h;
          } else if (ny > 0.5) {
            u = (x + w / 2) / w;
            v = (d / 2 - z) / d;
          } else if (ny < -0.5) {
            u = (x + w / 2) / w;
            v = (z + d / 2) / d;
          } else if (nz > 0.5) {
            u = (x + w / 2) / w;
            v = (y + h / 2) / h;
          } else {
            u = (-x + w / 2) / w;
            v = (y + h / 2) / h;
          }
          U.setXY(i, u, v);
          const cx = cl(x, ix),
            cy = cl(y, iy),
            cz = cl(z, iz);
          let dx = x - cx,
            dy = y - cy,
            dz = z - cz;
          const len = Math.hypot(dx, dy, dz);
          if (len < 1e-9) {
            P.setXYZ(i, x, y, z);
            continue;
          }
          dx /= len;
          dy /= len;
          dz /= len;
          P.setXYZ(i, cx + dx * r, cy + dy * r, cz + dz * r);
          N.setXYZ(i, dx, dy, dz);
        }
      }
    };
  },
  /* image-based lighting: a tiny studio (gradient sky + three soft boxes) baked into a PMREM environment for real reflections */
  studio() {
    const T = THREE,
      sc = new T.Scene(),
      c = document.createElement("canvas");
    c.width = 4;
    c.height = 256;
    const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#52678f");
    gr.addColorStop(0.5, "#222b42");
    gr.addColorStop(1, "#0b0e15");
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
    sc.add(
      new T.Mesh(
        new T.SphereGeometry(30, 32, 16),
        new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.BackSide }),
      ),
    );
    const soft = (w, h, p, col) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color(col[0], col[1], col[2]), side: T.DoubleSide }),
      );
      m.position.set(...p);
      m.lookAt(0, 0, 0);
      sc.add(m);
    };
    soft(9, 6, [8, 9, 12], [5, 5, 5]);
    soft(5, 12, [-14, 3, -4], [2.6, 1.7, 0.7]);
    soft(14, 3, [0, 16, 0], [3, 3.4, 4]);
    soft(6, 4, [-10, 2, 12], [1.2, 1.4, 1.8]);
    const pm = new T.PMREMGenerator(this.r),
      rt = pm.fromScene(sc, 0.03);
    this.scene.environment = rt.texture;
    pm.dispose();
  },
  decorate() {
    // shadows + reflection strength for the freshly built model
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      const ms = [].concat(o.material),
        glass = ms[0].transparent && ms[0].opacity < 0.9;
      o.castShadow = !glass;
      o.receiveShadow = true;
      ms.forEach((m) => {
        if (m.isMeshStandardMaterial) m.envMapIntensity = m.metalness > 0.4 ? 1.25 : 0.6;
      });
    });
  },

  init() {
    if (this.r) return;
    const T = THREE;
    this.rounded();
    this.r = new T.WebGLRenderer({ antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.r.outputEncoding = T.sRGBEncoding;
    this.r.toneMapping = T.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.15;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(40, 1, 0.1, 60);
    this.studio();
    this.scene.add(new T.HemisphereLight(0xdfe8ff, 0x1a1f2c, 0.5));
    const key = new T.DirectionalLight(0xffffff, 1.15);
    key.position.set(3.5, 6.5, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 4;
    const rim = new T.DirectionalLight(0xffb454, 0.55);
    rim.position.set(-5, 2, -3);
    this.scene.add(key, rim);
    const catcher = new T.Mesh(new T.CircleGeometry(5, 48), new T.ShadowMaterial({ opacity: 0.38 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = -1.955;
    catcher.receiveShadow = true;
    this.scene.add(catcher);
    const grid = new T.GridHelper(12, 24, 0x3a455e, 0x1f283a);
    grid.position.y = -2.05;
    this.scene.add(grid);
    const disc = new T.Mesh(
      new T.CylinderGeometry(2, 2.1, 0.07, 48),
      new T.MeshStandardMaterial({ color: 0x1b2233, roughness: 0.35, metalness: 0.5 }),
    );
    disc.position.y = -2;
    disc.receiveShadow = true;
    const ring = new T.Mesh(
      new T.TorusGeometry(2.08, 0.025, 8, 64),
      new T.MeshBasicMaterial({ color: 0xffb454 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.97;
    this.scene.add(disc, ring);
    this.ray = new T.Raycaster();
    this.bind(this.r.domElement);
    document.addEventListener("input", (e) => {
      if (e.target.id === "exp") {
        this.eGoal = +e.target.value / 100;
        this.kick();
      }
    });
  },

  resize(stage) {
    const w = stage.clientWidth || 600,
      h = Math.round(Math.max(280, Math.min(440, w * 0.7)));
    stage.style.height = h + "px";
    this.r.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.kick();
  },

  /* ---------- model ---------- */
  cat() {
    return S.models[this.curSig()]?.cat ?? S.cat;
  },
  rebuild() {
    const bp = this.bp(),
      cat = this.cat(),
      key =
        cat +
        slotsOf(cat)
          .map((sl) => bp[sl] || "-")
          .join(".");
    if (key === this.key) return;
    this.key = key;
    this.sel = null;
    this.dispose();
    cat === "mp3"
      ? this.make(bp)
      : cat === "pc"
        ? this.makePC(bp)
        : cat === "watch"
          ? this.makeWatch(bp)
          : cat === "console"
            ? this.makeConsole(bp)
            : cat === "drone"
              ? this.makeDrone(bp)
              : cat === "vr"
                ? this.makeVR(bp)
                : cat === "laptop"
                  ? this.makeLaptop(bp)
                  : this.makeGeneric(bp, cat);
    this.decorate();
  },
  dispose() {
    if (!this.root) return;
    this.root.traverse((o) => {
      o.geometry?.dispose();
      [].concat(o.material || []).forEach((m) => {
        m.map?.dispose();
        m.emissiveMap?.dispose();
        m.dispose();
      });
    });
    this.scene.remove(this.root);
  },
  make(bp) {
    const T = THREE,
      root = (this.root = new T.Group());
    this.parts = [];
    const metal = bp.case === "case_metal",
      pro = bp.board === "board_pro",
      dac = bp.chip === "chip_dac16";
    const mb = PART[bp.memory].stats.mb,
      hrs = PART[bp.battery].stats.h;
    const M = (o) => new T.MeshStandardMaterial(o),
      box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
    const tex = (w, h, draw) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      draw(c.getContext("2d"), w, h);
      const x = new T.CanvasTexture(c);
      x.encoding = T.sRGBEncoding;
      x.anisotropy = 4;
      return x;
    };
    const cyl = (r, len, m) => {
      const c = new T.Mesh(new T.CylinderGeometry(r, r, len, 20), m);
      c.rotation.x = Math.PI / 2;
      return c;
    };
    const rrect = (w, h, r) => {
      const s = new T.Shape(),
        x = -w / 2,
        y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y);
      s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r);
      s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h);
      s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r);
      s.quadraticCurveTo(x, y, x + r, y);
      return s;
    };
    const add = (key, slot, id, g, x, y, z) => {
      g.position.set(x, y, z);
      g.traverse((o) => {
        o.userData.slot = slot;
      });
      root.add(g);
      this.parts.push({ key, slot, id, g, base: g.position.clone() });
    };
    const caseMat = () =>
      M(
        metal
          ? { color: 0xc3ccdb, metalness: 0.6, roughness: 0.32 }
          : { color: 0x4a7bd0, metalness: 0.1, roughness: 0.45 },
      );
    const gold = "#e8c25a";

    // case: back tray + front lid
    const back = new T.Group(),
      ring = rrect(2, 3.4, 0.22);
    ring.holes.push(rrect(1.88, 3.28, 0.16));
    const plate = new T.Mesh(
      new T.ExtrudeGeometry(rrect(2, 3.4, 0.22), { depth: 0.1, bevelEnabled: false }),
      caseMat(),
    );
    const wall = new T.Mesh(new T.ExtrudeGeometry(ring, { depth: 0.46, bevelEnabled: false }), caseMat());
    wall.position.z = 0.1;
    back.add(plate, wall);
    add("back", "case", bp.case, back, 0, 0, -0.49);

    const lid = rrect(2, 3.4, 0.22);
    if (bp.screen) {
      const h = new T.Path();
      h.moveTo(-0.67, 0.43);
      h.lineTo(0.67, 0.43);
      h.lineTo(0.67, 1.27);
      h.lineTo(-0.67, 1.27);
      lid.holes.push(h);
    }
    const wheelHole = new T.Path();
    wheelHole.absarc(0, -0.95, 0.68, 0, Math.PI * 2, true);
    lid.holes.push(wheelHole);
    const front = new T.Group();
    front.add(new T.Mesh(new T.ExtrudeGeometry(lid, { depth: 0.06, bevelEnabled: false }), caseMat()));
    if (!bp.screen)
      for (let i = 0; i < 5; i++) {
        const b = box(1.1, 0.05, 0.02, M({ color: 0x101419, roughness: 0.9 }));
        b.position.set(0, 0.55 + i * 0.15, 0.07);
        front.add(b);
      }
    add("front", "case", bp.case, front, 0, 0, 0.07);

    // board with traces
    const pcb = M({
        color: 0xffffff,
        roughness: 0.55,
        map: tex(256, 512, (g, w, h) => {
          g.fillStyle = pro ? "#14604a" : "#1b7a45";
          g.fillRect(0, 0, w, h);
          let sd = 7;
          const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
          g.strokeStyle = pro ? gold : "#8fdba8";
          g.fillStyle = gold;
          g.lineWidth = 3;
          g.lineCap = "round";
          for (let i = 0; i < 28; i++) {
            let x = rnd() * w,
              y = rnd() * h;
            g.beginPath();
            g.moveTo(x, y);
            for (let k = 0; k < 3; k++) {
              if (k % 2) y += (rnd() - 0.5) * 170;
              else x += (rnd() - 0.5) * 170;
              g.lineTo(x, y);
            }
            g.stroke();
            g.beginPath();
            g.arc(x, y, 5, 0, 6.3);
            g.fill();
          }
          if (pro) {
            g.lineWidth = 6;
            g.strokeRect(6, 6, w - 12, h - 12);
          }
        }),
      }),
      edge = M({ color: pro ? 0x0e3d30 : 0x145c34 });
    add(
      "board",
      "board",
      bp.board,
      new T.Mesh(new T.BoxGeometry(1.76, 3.2, 0.06), [edge, edge, edge, edge, pcb, edge]),
      0,
      0,
      -0.1,
    );

    // chip with legs
    const chip = new T.Group(),
      body = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(128, 128, (g, w, h) => {
          g.fillStyle = "#15181f";
          g.fillRect(0, 0, w, h);
          g.fillStyle = "#555e72";
          g.beginPath();
          g.arc(18, 18, 7, 0, 6.3);
          g.fill();
          g.fillStyle = "#ffb454";
          g.font = "700 22px monospace";
          g.textAlign = "center";
          g.fillText(dac ? "16-BIT" : "8-BIT", w / 2, 66);
          g.fillText(dac ? "DAC" : "AUDIO", w / 2, 92);
        }),
      }),
      dark = M({ color: 0x15181f, roughness: 0.5 }),
      pin = M({ color: 0xc9d2e3, metalness: 0.8, roughness: 0.3 });
    chip.add(new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.08), [dark, dark, dark, dark, body, dark]));
    const leg = new T.BoxGeometry(0.04, 0.1, 0.02);
    for (let i = 0; i < 5; i++)
      for (const [x, y, rz] of [
        [-0.29, -0.2 + i * 0.1, 1.57],
        [0.29, -0.2 + i * 0.1, 1.57],
        [-0.2 + i * 0.1, -0.29, 0],
        [-0.2 + i * 0.1, 0.29, 0],
      ]) {
        const l = new T.Mesh(leg, pin);
        l.position.set(x, y, -0.03);
        l.rotation.z = rz;
        chip.add(l);
      }
    add("chip", "chip", bp.chip, chip, 0.45, 0.05, -0.02);

    // memory module
    const mw = mb > 16 ? 0.8 : 0.6,
      mh = mb > 16 ? 0.4 : 0.3;
    const mem = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(256, 128, (g, w, h) => {
          g.fillStyle = "#2a5fb0";
          g.fillRect(0, 0, w, h);
          g.fillStyle = "#15181f";
          g.fillRect(20, 14, 90, 56);
          g.fillRect(140, 14, 90, 56);
          g.fillStyle = "#dbe7ff";
          g.font = "700 26px monospace";
          g.textAlign = "center";
          g.fillText(mb + "MB", w / 2, 100);
          g.fillStyle = gold;
          for (let x = 8; x < w - 8; x += 12) g.fillRect(x, h - 14, 8, 14);
        }),
      }),
      mside = M({ color: 0x1d4688 });
    add(
      "memory",
      "memory",
      bp.memory,
      new T.Mesh(new T.BoxGeometry(mw, mh, 0.04), [mside, mside, mside, mside, mem, mside]),
      -0.45,
      0.05,
      -0.04,
    );

    // battery
    const th = 0.12 + hrs * 0.012,
      bt = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(192, 240, (g, w, h) => {
          g.fillStyle = "#232a38";
          g.fillRect(0, 0, w, h);
          g.strokeStyle = "#9fb0cc";
          g.lineWidth = 6;
          g.strokeRect(6, 6, w - 12, h - 12);
          g.fillStyle = "#5be3a1";
          const n = hrs >= 10 ? 4 : hrs >= 6 ? 3 : 2;
          for (let i = 0; i < n; i++) g.fillRect(36, h - 56 - i * 46, w - 72, 34);
          g.fillStyle = "#d8e0ee";
          g.font = "700 30px monospace";
          g.textAlign = "center";
          g.fillText(hrs + "h", w / 2, 44);
        }),
      }),
      bside = M({ color: 0x3a4356, metalness: 0.6, roughness: 0.4 });
    add(
      "battery",
      "battery",
      bp.battery,
      new T.Mesh(new T.BoxGeometry(1.2, 1.5, th), [bside, bside, bside, bside, bt, bside]),
      0,
      -0.1,
      -0.4 + th / 2,
    );

    // wheel / buttons
    const wheel = new T.Group(),
      padM = M({ color: 0xd8e0ee, roughness: 0.4 });
    wheel.add(cyl(0.62, 0.1, M({ color: 0x20252f, roughness: 0.6 })));
    for (const [x, y] of [
      [0, 0.4],
      [0, -0.4],
      [-0.4, 0],
      [0.4, 0],
    ]) {
      const p = cyl(0.13, 0.12, padM);
      p.position.set(x, y, 0.06);
      wheel.add(p);
    }
    const mid = cyl(0.2, 0.14, M({ color: 0xffb454, roughness: 0.4 }));
    mid.position.z = 0.07;
    wheel.add(mid);
    add("buttons", "buttons", bp.buttons, wheel, 0, -0.95, 0.07);

    // jack
    const jack = new T.Group(),
      jm = M({ color: 0xc9d2e3, metalness: 0.8, roughness: 0.3 });
    const jb = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.36, 20), jm),
      jc = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.02, 16), M({ color: 0x0d1017 }));
    jc.position.y = 0.181;
    jack.add(jb, jc);
    add("jack", "jack", bp.jack, jack, 0.55, 1.47, -0.01);

    // screen
    if (bp.screen) {
      const sc = M({
          color: 0x000000,
          emissive: 0xffffff,
          emissiveIntensity: 0.9,
          emissiveMap: tex(256, 160, (g, w, h) => {
            g.fillStyle = "#06201f";
            g.fillRect(0, 0, w, h);
            g.fillStyle = "#5be3a1";
            g.font = "700 26px monospace";
            g.textAlign = "center";
            g.fillText("♪ TRACK 01", w / 2, 70);
            g.font = "16px monospace";
            g.fillText("GARAGE BAND", w / 2, 100);
            g.fillRect(24, 124, w - 48, 8);
            g.fillStyle = "#ffb454";
            g.fillRect(24, 124, (w - 48) * 0.4, 8);
          }),
        }),
        sd = M({ color: 0x0d1017 });
      add(
        "screen",
        "screen",
        bp.screen,
        new T.Mesh(new T.BoxGeometry(1.3, 0.8, 0.05), [sd, sd, sd, sd, sc, sd]),
        0,
        0.85,
        -0.02,
      );
    }
    this.scene.add(root);
    this.hl();
  },

  DIMS: { phone: [1.5, 2.9], camera: [3.1, 1.9], tablet: [2.6, 3.4], laptop: [3.4, 2.4], pc: [1.8, 3.4] },
  tex(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const x = new THREE.CanvasTexture(c);
    x.encoding = THREE.sRGBEncoding;
    x.anisotropy = 4;
    return x;
  },
  makePC(bp) {
    // 90s tower: side view is the board plane (XY), the front faces +x, the smoked side window faces +z
    const T = THREE,
      root = (this.root = new T.Group());
    this.parts = [];
    const P = (sl) => bp[sl] && PART[bp[sl]],
      tex = (w, h, d) => this.tex(w, h, d),
      gold = "#e8c25a";
    const M = (o) => new T.MeshStandardMaterial(o),
      box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
    const cyl = (r, len, m, z) => {
      const c = new T.Mesh(new T.CylinderGeometry(r, r, len, 28), m);
      if (z) c.rotation.x = Math.PI / 2;
      return c;
    };
    const label = (g, txt, w, y, col, size) => {
      g.fillStyle = col;
      g.font = `700 ${size}px monospace`;
      g.textAlign = "center";
      g.fillText(txt, w / 2, y);
    };
    const add = (key, slot, g, x, y, z, off) => {
      g.position.set(x, y, z);
      g.traverse((o) => {
        o.userData.slot = slot;
      });
      root.add(g);
      this.parts.push({ key, slot, id: bp[slot], g, off, base: g.position.clone() });
    };
    const L = 2.7,
      H = 3.2,
      D = 1.5,
      ct = tierOf(P("case")),
      cc = ct >= 3 ? 0x9fb4d4 : ct === 2 ? 0x3b414e : 0xd9d3bf;
    const shell = () => M({ color: cc, roughness: ct >= 2 ? 0.38 : 0.7, metalness: ct >= 2 ? 0.5 : 0.04 }),
      dark = M({ color: 0x0f1318, roughness: 0.5, metalness: 0.3 }),
      metal = M({ color: 0xc9d2e3, metalness: 0.8, roughness: 0.3 });
    const zb = -D / 2 + 0.14; // board surface height

    const back = new T.Group(),
      bp0 = box(L, H, 0.08, shell());
    bp0.position.z = -D / 2 + 0.04;
    back.add(bp0);
    for (const [w, h, d, x, y] of [
      [L, 0.08, D, 0, H / 2 - 0.04],
      [L, 0.08, D, 0, -H / 2 + 0.04],
      [0.08, H, D, -L / 2 + 0.04, 0],
    ]) {
      const wl = box(w, h, d, shell());
      wl.position.set(x, y, 0);
      back.add(wl);
    }
    for (let i = 0; i < 7; i++) {
      const v = box(0.05, 0.5, 0.02, dark);
      v.position.set(-L / 2 + 0.02, -0.9 + i * 0.0, -D / 2 + 0.2 + i * 0.17);
      v.scale.set(1, 1, 1);
      back.add(v);
    }
    add("back", "case", back, 0, 0, 0, [0, 0, -2.3]);

    const front = new T.Group(),
      bz = box(0.1, H, D, shell());
    bz.position.x = L / 2 - 0.05;
    front.add(bz);
    for (let i = 0; i < 3; i++) {
      const b = box(0.04, 0.3, 1.0, dark);
      b.position.set(L / 2 + 0.01, H * 0.3 - i * 0.42, 0);
      front.add(b);
      const sl = box(0.05, 0.03, 0.7, M({ color: 0x555c68 }));
      sl.position.set(L / 2 + 0.02, H * 0.3 - i * 0.42, 0);
      front.add(sl);
    }
    const fl = box(0.05, 0.1, 0.55, dark);
    fl.position.set(L / 2 + 0.02, -0.2, -0.15);
    front.add(fl);
    const pb = box(0.07, 0.16, 0.16, M({ color: ct >= 2 ? 0x5be3a1 : 0xe9e4d2 }));
    pb.position.set(L / 2 + 0.03, -0.75, 0.35);
    front.add(pb);
    for (const [z, c] of [
      [-0.2, 0x39ff88],
      [-0.45, 0xffb454],
    ]) {
      const l = box(0.06, 0.06, 0.06, M({ color: c, emissive: c, emissiveIntensity: 1 }));
      l.position.set(L / 2 + 0.03, -0.75, z);
      front.add(l);
    }
    for (let i = 0; i < 5; i++) {
      const v = box(0.03, 0.04, 0.9, dark);
      v.position.set(L / 2 + 0.01, -1.15 - i * 0.09, 0);
      front.add(v);
    }
    add("front", "case", front, 0, 0, 0, [2.4, 0, 0]);

    const side = new T.Group(),
      glassM = M({
        color: 0x1a2a44,
        metalness: 0.5,
        roughness: 0.15,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      });
    const win = box(L - 0.16, H - 0.16, 0.03, glassM);
    win.raycast = () => {};
    side.add(win);
    for (const [w, h, x, y] of [
      [L, 0.1, 0, H / 2 - 0.05],
      [L, 0.1, 0, -H / 2 + 0.05],
      [0.1, H, -L / 2 + 0.05, 0],
      [0.1, H, L / 2 - 0.05, 0],
    ]) {
      const f = box(w, h, 0.06, shell());
      f.position.set(x, y, 0);
      side.add(f);
    }
    const badge = M({
      color: 0xffffff,
      roughness: 0.5,
      map: tex(256, 64, (g, w, h) => {
        g.fillStyle = "#111620";
        g.fillRect(0, 0, w, h);
        label(g, "GARAGE BYTE '95", w, 30, "#ffb454", 22);
        label(g, "PC Mk" + tierOf(P("chip") || { tier: 1 }), w, 52, "#9fb0cc", 16);
      }),
    });
    const bd = box(0.9, 0.22, 0.02, [dark, dark, dark, dark, badge, dark]);
    bd.position.set(0.6, -H / 2 + 0.35, 0.03);
    side.add(bd);
    add("side", "case", side, 0, 0, D / 2 - 0.02, [0, 0, 2.8]);

    const pro = tierOf(P("board")) >= 3,
      bw = L * 0.72,
      bh = H * 0.66,
      bx = -L * 0.12,
      by = -0.06;
    const pcb = M({
        color: 0xffffff,
        roughness: 0.55,
        map: tex(256, 256, (g, w, h) => {
          g.fillStyle = pro ? "#14604a" : "#1b7a45";
          g.fillRect(0, 0, w, h);
          let sd = 7;
          const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
          g.strokeStyle = pro ? gold : "#8fdba8";
          g.fillStyle = gold;
          g.lineWidth = 3;
          g.lineCap = "round";
          for (let i = 0; i < 30; i++) {
            let x = rnd() * w,
              y = rnd() * h;
            g.beginPath();
            g.moveTo(x, y);
            for (let k = 0; k < 3; k++) {
              if (k % 2) y += (rnd() - 0.5) * 150;
              else x += (rnd() - 0.5) * 150;
              g.lineTo(x, y);
            }
            g.stroke();
            g.beginPath();
            g.arc(x, y, 5, 0, 6.3);
            g.fill();
          }
        }),
      }),
      edge = M({ color: pro ? 0x0e3d30 : 0x145c34 }),
      bd2 = new T.Group();
    bd2.add(new T.Mesh(new T.BoxGeometry(bw, bh, 0.04), [edge, edge, edge, edge, pcb, edge]));
    for (let i = 0; i < 3; i++) {
      const sl = box(0.7 - i * 0.1, 0.07, 0.06, M({ color: i === 2 ? 0x2b2f3a : 0xe8e2d0 }));
      sl.position.set(-0.25 + i * 0.05, -0.35 - i * 0.3, 0.04);
      bd2.add(sl);
    }
    const bat = cyl(0.09, 0.05, metal, true);
    bat.position.set(bw * 0.3, bh * 0.3, 0.04);
    bd2.add(bat);
    add("board", "board", bd2, bx, by, zb - 0.02, [0, 0, -0.9]);

    const g = P("chip").stats.g,
      cpu = new T.Group(),
      cb = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(128, 128, (c, w, h) => {
          c.fillStyle = "#15181f";
          c.fillRect(0, 0, w, h);
          label(c, "G" + g, w, 62, "#ffb454", 38);
          label(c, "CPU", w, 98, "#9fb0cc", 22);
        }),
      });
    cpu.add(box(0.66, 0.66, 0.06, M({ color: 0xe8e2d0, roughness: 0.6 })));
    const die = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.06), [dark, dark, dark, dark, cb, dark]);
    die.position.z = 0.06;
    cpu.add(die);
    if (g >= 2)
      for (let i = 0; i < 4 + g; i++) {
        const f = box(0.56, 0.56, 0.02, metal);
        f.position.z = 0.12 + i * 0.05;
        cpu.add(f);
      }
    if (g >= 3) {
      const fan = cyl(0.24, 0.05, dark, true);
      fan.position.z = 0.12 + 7 * 0.05 + 0.05;
      cpu.add(fan);
      const hub = cyl(0.07, 0.06, metal, true);
      hub.position.z = fan.position.z + 0.01;
      cpu.add(hub);
    }
    add("chip", "chip", cpu, bx - 0.55, by + 0.6, zb + 0.06, [-0.3, 0.4, 1.1]);

    const mt = tierOf(P("memory")),
      mb = P("memory").stats.mb,
      mem = new T.Group(),
      mm = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(128, 256, (c, w, h) => {
          c.fillStyle = "#2a5fb0";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#15181f";
          for (let i = 0; i < 4; i++) c.fillRect(20, 14 + i * 50, 88, 38);
          label(c, mb >= 1024 ? mb / 1024 + "GB" : mb + "MB", w, 244, "#dbe7ff", 26);
        }),
      }),
      ms = M({ color: 0x1d4688 });
    for (let i = 0; i < mt + 1; i++) {
      const st = new T.Mesh(new T.BoxGeometry(0.06, 0.85, 0.34), [mm, ms, ms, ms, ms, ms]);
      st.position.set(i * 0.16, 0, 0);
      mem.add(st);
    }
    add("memory", "memory", mem, bx + 0.65, by + 0.6, zb + 0.2, [0.5, 0.4, 1.3]);

    if (P("gpu")) {
      const gp = new T.Group(),
        fans = tierOf(P("gpu")),
        shr = M({ color: fans >= 3 ? 0x7a1f2a : 0x1f2a44, roughness: 0.45, metalness: 0.4 });
      gp.add(box(1.5, 0.05, 0.95, M({ color: 0x1b3f8a, roughness: 0.5 })));
      const sh = box(1.3, 0.16, 0.7, shr);
      sh.position.set(0.05, 0.11, 0.05);
      gp.add(sh);
      for (let i = 0; i < Math.min(2, fans); i++) {
        const f = cyl(0.2, 0.03, dark);
        f.position.set(-0.25 + i * 0.5, 0.2, 0.05);
        gp.add(f);
      }
      const br = box(0.04, 0.4, 0.06, metal);
      br.position.set(-0.73, 0.1, -0.45);
      gp.add(br);
      add("gpu", "gpu", gp, bx - 0.1, by - 0.75, zb + 0.5, [0, -0.6, 1.7]);
    }
    if (P("psu")) {
      const grille = M({
          color: 0xffffff,
          metalness: 0.6,
          roughness: 0.4,
          map: tex(128, 128, (c, w, h) => {
            c.fillStyle = "#8a94a8";
            c.fillRect(0, 0, w, h);
            c.strokeStyle = "#3c4252";
            c.lineWidth = 3;
            for (let r = 14; r < 56; r += 11) {
              c.beginPath();
              c.arc(w / 2, h / 2, r, 0, 6.3);
              c.stroke();
            }
            label(c, "PSU", w, 122, "#1b2030", 16);
          }),
        }),
        pm = M({ color: 0x8a94a8, metalness: 0.7, roughness: 0.35 });
      add(
        "psu",
        "psu",
        new T.Mesh(new T.BoxGeometry(1.15, 0.85, 1.0), [pm, pm, pm, pm, grille, pm]),
        -L / 2 + 0.75,
        H / 2 - 0.55,
        -D / 2 + 0.62,
        [-0.6, 0.6, -0.9],
      );
    }
    root.rotation.y = -0.28;
    root.position.y = -1.7 + H / 2;
    this.scene.add(root);
    this.hl();
  },
  kit(bp) {
    // shared helpers for the modern-device models
    const T = THREE,
      root = (this.root = new T.Group());
    this.parts = [];
    const k = { T, root };
    k.P = (sl) => bp[sl] && PART[bp[sl]];
    k.M = (o) => new T.MeshStandardMaterial(o);
    k.box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
    k.cyl = (r, len, m, ax) => {
      const c = new T.Mesh(new T.CylinderGeometry(r, r, len, 36), m);
      if (ax === "z") c.rotation.x = Math.PI / 2;
      if (ax === "x") c.rotation.z = Math.PI / 2;
      return c;
    };
    k.label = (g, txt, w, y, col, size) => {
      g.fillStyle = col;
      g.font = `700 ${size}px monospace`;
      g.textAlign = "center";
      g.fillText(txt, w / 2, y);
    };
    k.add = (key, slot, g, x, y, z, off) => {
      g.position.set(x, y, z);
      g.traverse((o) => {
        o.userData.slot = slot;
      });
      root.add(g);
      this.parts.push({ key, slot, id: bp[slot], g, off, base: g.position.clone() });
      return g;
    };
    k.tier = (sl) => tierOf(k.P(sl) || { tier: 1 });
    k.pcb = (seed, pro) =>
      k.M({
        color: 0xffffff,
        roughness: 0.55,
        map: this.tex(256, 256, (g, w, h) => {
          g.fillStyle = pro ? "#14604a" : "#1b7a45";
          g.fillRect(0, 0, w, h);
          let sd = seed;
          const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
          g.strokeStyle = pro ? "#e8c25a" : "#8fdba8";
          g.fillStyle = "#e8c25a";
          g.lineWidth = 3;
          g.lineCap = "round";
          for (let i = 0; i < 28; i++) {
            let x = rnd() * w,
              y = rnd() * h;
            g.beginPath();
            g.moveTo(x, y);
            for (let j = 0; j < 3; j++) {
              if (j % 2) y += (rnd() - 0.5) * 150;
              else x += (rnd() - 0.5) * 150;
              g.lineTo(x, y);
            }
            g.stroke();
            g.beginPath();
            g.arc(x, y, 5, 0, 6.3);
            g.fill();
          }
        }),
      });
    k.chipTex = (g3, w = 128) =>
      k.M({
        color: 0xffffff,
        roughness: 0.5,
        map: this.tex(w, w, (c, ww, hh) => {
          c.fillStyle = "#15181f";
          c.fillRect(0, 0, ww, hh);
          k.label(c, "G" + g3, ww, hh * 0.48, "#ffb454", hh * 0.3);
          k.label(c, "CPU", ww, hh * 0.78, "#9fb0cc", hh * 0.17);
        }),
      });
    k.shell = (ct) =>
      k.M(
        ct >= 3
          ? { color: 0xa7b9d8, metalness: 0.6, roughness: 0.3 }
          : ct === 2
            ? { color: 0x3b414e, metalness: 0.5, roughness: 0.38 }
            : { color: 0xe6e1d2, metalness: 0.05, roughness: 0.65 },
      );
    k.dark = k.M({ color: 0x0f1318, roughness: 0.5, metalness: 0.3 });
    k.metal = k.M({ color: 0xc9d2e3, metalness: 0.8, roughness: 0.3 });
    return k;
  },
  finish(root, ry, rx, y) {
    root.rotation.y = ry;
    root.rotation.x = rx;
    root.position.y = y;
    this.scene.add(root);
    this.hl();
  },
  makeWatch(bp) {
    // round smartwatch: case with straps, sensor back, coin battery, board, chip, memory, screen, bezel
    const { T, root, P, M, box, cyl, label, add, tier, pcb, chipTex, shell, dark, metal } = this.kit(bp),
      ct = tier("case"),
      sh = shell(ct);
    const back = new T.Group(),
      body = cyl(1.2, 0.5, sh, "z");
    back.add(body);
    for (const sgn of [1, -1]) {
      const st = box(0.95, 1.25, 0.16, M({ color: 0x242a38, roughness: 0.85 }));
      st.position.set(0, sgn * 1.7, -0.12);
      back.add(st);
      for (let i = 0; i < 4; i++) {
        const h = box(0.1, 0.08, 0.02, metal);
        h.position.set(0, sgn * (1.5 + i * 0.22), -0.03);
        back.add(h);
      }
    }
    const cr = cyl(0.13, 0.22, metal, "x");
    cr.position.set(1.25, 0.2, 0);
    back.add(cr);
    add("back", "case", back, 0, 0, 0, [0, 0, -2.2]);
    add("front", "case", new T.Mesh(new T.TorusGeometry(1.02, 0.09, 14, 56), sh), 0, 0, 0.3, [0, 0, 2.3]);
    if (P("sensor")) {
      const sn = new T.Group();
      sn.add(cyl(0.55, 0.06, dark, "z"));
      for (const a of [0, 2.1, 4.2]) {
        const l = cyl(0.09, 0.02, M({ color: 0x39ff88, emissive: 0x39ff88, emissiveIntensity: 1 }), "z");
        l.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.04);
        sn.add(l);
      }
      add("sensor", "sensor", sn, 0, 0, -0.3, [0, 0, -3.1]);
    }
    add(
      "battery",
      "battery",
      cyl(0.62, 0.14, M({ color: 0x8a94a8, metalness: 0.7, roughness: 0.35 }), "z"),
      0,
      0,
      -0.12,
      [0, 0, -1.3],
    );
    const pro = tier("board") >= 3,
      bm = M({ color: pro ? 0x0e3d30 : 0x145c34 });
    add(
      "board",
      "board",
      new T.Mesh(new T.CylinderGeometry(0.86, 0.86, 0.04, 40), [bm, pcb(9, pro), bm]).rotateX(Math.PI / 2),
      0,
      0,
      0.02,
      [0, 0, -0.2],
    );
    const g = P("chip").stats.g,
      cp = new T.Group();
    cp.add(new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.06), [dark, dark, dark, dark, chipTex(g), dark]));
    cp.rotation.z = 0.4;
    add("chip", "chip", cp, -0.2, 0.15, 0.08, [-0.2, 0.2, 0.9]);
    const mb = P("memory").stats.mb,
      mm = M({
        color: 0xffffff,
        roughness: 0.5,
        map: this.tex(128, 64, (c, w, h) => {
          c.fillStyle = "#2a5fb0";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#15181f";
          c.fillRect(8, 8, 50, 30);
          label(c, mb >= 1024 ? mb / 1024 + "GB" : mb + "MB", w, 58, "#dbe7ff", 14);
        }),
      });
    add(
      "memory",
      "memory",
      new T.Mesh(new T.BoxGeometry(0.55, 0.3, 0.05), [dark, dark, dark, dark, mm, dark]),
      0.3,
      -0.2,
      0.08,
      [0.2, -0.2, 1.3],
    );
    if (P("screen")) {
      const sc = M({
        color: 0x000000,
        emissive: 0xffffff,
        emissiveIntensity: 0.95,
        emissiveMap: this.tex(256, 256, (c, w, h) => {
          c.fillStyle = "#06201f";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#ffb454";
          c.lineWidth = 12;
          c.lineCap = "round";
          c.beginPath();
          c.arc(w / 2, h / 2, 104, -2.2, 1.2);
          c.stroke();
          c.strokeStyle = "#5be3a1";
          c.beginPath();
          c.arc(w / 2, h / 2, 82, 0.6, 4.0);
          c.stroke();
          label(c, "10:09", w, h / 2 + 18, "#e8fff4", 52);
          label(c, "GARAGE BYTE", w, h / 2 + 52, "#5be3a1", 15);
        }),
      });
      add(
        "screen",
        "screen",
        new T.Mesh(new T.CylinderGeometry(0.96, 0.96, 0.05, 48), [dark, sc, dark]).rotateX(Math.PI / 2),
        0,
        0,
        0.28,
        [0, 0, 1.7],
      );
    }
    this.finish(root, -0.45, 0.1, 0.1);
  },
  makeConsole(bp) {
    // flat console: bottom tray + top shell with disc slot, internals stacked in between, a gamepad beside it
    const { T, root, P, M, box, cyl, label, add, tier, pcb, chipTex, shell, dark, metal } = this.kit(bp),
      ct = tier("case"),
      sh = shell(ct),
      L = 3.2,
      D = 2.1,
      H = 0.62;
    const tray = new T.Group(),
      fl = box(L, 0.06, D, sh);
    fl.position.y = -H / 2 + 0.03;
    tray.add(fl);
    for (const [w, h, d, x, z] of [
      [L, H, 0.06, 0, D / 2 - 0.03],
      [L, H, 0.06, 0, -D / 2 + 0.03],
      [0.06, H, D, L / 2 - 0.03, 0],
      [0.06, H, D, -L / 2 + 0.03, 0],
    ]) {
      const wl = box(w, h, d, sh);
      wl.position.set(x, 0, z);
      tray.add(wl);
    }
    add("back", "case", tray, 0, 0, 0, [0, -1.5, 0]);
    const top = new T.Group(),
      lid = box(L, 0.06, D, sh);
    lid.position.y = H / 2 - 0.03;
    top.add(lid);
    const slot = box(1.6, 0.02, 0.06, dark);
    slot.position.set(-0.3, H / 2 + 0.005, 0.5);
    top.add(slot);
    const led = M({ color: 0x39ff88, emissive: 0x39ff88, emissiveIntensity: 1.2 });
    const l1 = box(0.5, 0.02, 0.05, led);
    l1.position.set(-0.3, H / 2 + 0.005, 0.72);
    top.add(l1);
    const pw = cyl(
      0.1,
      0.03,
      ct >= 2 ? M({ color: 0xffb454, emissive: 0xffb454, emissiveIntensity: 0.6 }) : metal,
    );
    pw.position.set(1.15, H / 2 + 0.01, -0.55);
    top.add(pw);
    for (let i = 0; i < 9; i++) {
      const v = box(0.02, 0.02, 0.8, dark);
      v.position.set(-1.35 + i * 0.1, H / 2 + 0.005, -0.5);
      top.add(v);
    }
    const badge = M({
      color: 0xffffff,
      map: this.tex(128, 32, (c, w, h) => {
        c.fillStyle = "#111620";
        c.fillRect(0, 0, w, h);
        label(c, "GB'95", w, 23, "#ffb454", 18);
      }),
    });
    const bd = box(0.7, 0.02, 0.18, [dark, dark, badge, dark, dark, dark]);
    bd.position.set(0.85, H / 2 + 0.01, 0.6);
    top.add(bd);
    add("front", "case", top, 0, 0, 0, [0, 2.2, 0]);
    const pro = tier("board") >= 3,
      bm = M({ color: pro ? 0x0e3d30 : 0x145c34 });
    add(
      "board",
      "board",
      new T.Mesh(new T.BoxGeometry(L * 0.86, 0.03, D * 0.8), [bm, bm, pcb(11, pro), bm, bm, bm]),
      -0.05,
      -H / 2 + 0.12,
      0,
      [0, -0.6, 0],
    );
    const g = P("chip").stats.g,
      cp = new T.Group();
    cp.add(box(0.6, 0.06, 0.6, M({ color: 0xe8e2d0 })));
    const die = new T.Mesh(new T.BoxGeometry(0.46, 0.06, 0.46), [dark, dark, chipTex(g), dark, dark, dark]);
    die.position.y = 0.06;
    cp.add(die);
    if (g >= 2)
      for (let i = 0; i < 3 + g; i++) {
        const f = box(0.5, 0.02, 0.5, metal);
        f.position.y = 0.12 + i * 0.045;
        cp.add(f);
      }
    if (g >= 3) {
      const fan = cyl(0.22, 0.04, dark);
      fan.position.y = 0.12 + 6 * 0.045 + 0.05;
      cp.add(fan);
    }
    add("chip", "chip", cp, -0.7, -H / 2 + 0.2, -0.35, [-0.4, 0.7, 0]);
    const mb = P("memory").stats.mb,
      mm = M({
        color: 0xffffff,
        map: this.tex(128, 128, (c, w, h) => {
          c.fillStyle = "#2a5fb0";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#15181f";
          for (let i = 0; i < 3; i++) c.fillRect(8, 8 + i * 38, 112, 28);
          label(c, mb >= 1024 ? mb / 1024 + "GB" : mb + "MB", w, 122, "#dbe7ff", 18);
        }),
      }),
      ms = M({ color: 0x1d4688 });
    const mem = new T.Group();
    for (let i = 0; i < tier("memory") + 1; i++) {
      const st = new T.Mesh(new T.BoxGeometry(0.7, 0.05, 0.22), [ms, ms, mm, ms, ms, ms]);
      st.position.set(0, 0.1, i * 0.27);
      mem.add(st);
    }
    add("memory", "memory", mem, 0.55, -H / 2 + 0.2, -0.4, [0.6, 0.5, 0]);
    const gp = new T.Group(),
      fans = tier("gpu");
    gp.add(box(1.4, 0.04, 0.8, M({ color: 0x1b3f8a, roughness: 0.5 })));
    const shr = box(
      1.3,
      0.14,
      0.66,
      M({ color: fans >= 3 ? 0x7a1f2a : 0x1f2a44, roughness: 0.45, metalness: 0.4 }),
    );
    shr.position.y = 0.1;
    gp.add(shr);
    for (let i = 0; i < Math.min(2, fans); i++) {
      const f = cyl(0.2, 0.03, dark);
      f.position.set(-0.3 + i * 0.55, 0.19, 0);
      gp.add(f);
    }
    add("gpu", "gpu", gp, -0.1, -H / 2 + 0.2, 0.5, [0, 0.55, 0.9]);
    const pm = M({ color: 0x8a94a8, metalness: 0.7, roughness: 0.35 }),
      grille = M({
        color: 0xffffff,
        metalness: 0.6,
        roughness: 0.4,
        map: this.tex(128, 128, (c, w, h) => {
          c.fillStyle = "#8a94a8";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#3c4252";
          c.lineWidth = 3;
          for (let r = 14; r < 56; r += 11) {
            c.beginPath();
            c.arc(w / 2, h / 2, r, 0, 6.3);
            c.stroke();
          }
        }),
      });
    add(
      "psu",
      "psu",
      new T.Mesh(new T.BoxGeometry(0.9, 0.42, 0.9), [pm, pm, grille, pm, pm, pm]),
      L / 2 - 0.65,
      -H / 2 + 0.28,
      -0.6,
      [1.0, 0, -0.4],
    );
    const pad = new T.Group(),
      pb = M({ color: ct >= 2 ? 0x1a1f2b : 0xe6e1d2, roughness: 0.6 }); // decorative gamepad (not a part)
    pad.add(box(1.5, 0.18, 0.8, pb));
    for (const sg of [-1, 1]) {
      const gr = cyl(0.2, 0.2, pb);
      gr.rotation.x = Math.PI / 2;
      gr.position.set(sg * 0.62, -0.02, 0.45);
      pad.add(gr);
    }
    const dp = box(0.1, 0.04, 0.26, dark);
    dp.position.set(-0.5, 0.11, 0);
    pad.add(dp);
    const dp2 = dp.clone();
    dp2.rotation.y = Math.PI / 2;
    pad.add(dp2);
    [
      [0.4, 0x5be3a1],
      [0.6, 0xffb454],
      [0.5, 0xff6b6b],
    ].forEach(([x, c], i) => {
      const b = cyl(0.07, 0.04, M({ color: c, emissive: c, emissiveIntensity: 0.4 }));
      b.position.set(x, 0.11, -0.15 + (i % 2) * 0.25);
      pad.add(b);
    });
    pad.position.set(0, -H / 2 + 0.09 - 0.1, D / 2 + 1.3);
    root.add(pad);
    this.finish(root, -0.5, 0.42, -0.3);
  },
  makeDrone(bp) {
    // quad-copter: frame with 4 arms, motors + props, flight board, battery slung below, gimbal camera, antennas
    const { T, root, P, M, box, cyl, label, add, tier, pcb, chipTex, shell, dark, metal } = this.kit(bp),
      ct = tier("case"),
      sh = shell(ct);
    const frame = new T.Group(),
      body = box(1.3, 0.38, 1.6, sh);
    frame.add(body);
    const cn = [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    for (const [sx, sz] of cn) {
      const ar = box(2.1, 0.12, 0.2, M({ color: 0x1a1f2b, roughness: 0.6 }));
      ar.position.set(sx * 1.0, 0.0, sz * 0.9);
      ar.rotation.y = -sx * sz * 0.62;
      ar.position.set(sx * 1.05, 0, sz * 1.0);
      frame.add(ar);
      const leg = box(0.08, 0.55, 0.08, dark);
      leg.position.set(sx * 0.45, -0.4, sz * 0.55);
      frame.add(leg);
    }
    add("back", "case", frame, 0, 0, 0, [0, -1.2, 0]);
    const motors = new T.Group(),
      mc = M({ color: 0x2a3348, metalness: 0.7, roughness: 0.35 });
    for (const [sx, sz] of cn) {
      const m = cyl(0.26, 0.3, mc);
      m.position.set(sx * 1.95, 0.22, sz * 1.5);
      motors.add(m);
      const pr = box(2.2, 0.03, 0.2, M({ color: 0xc9d2e3, transparent: true, opacity: 0.75 }));
      pr.position.set(sx * 1.95, 0.42, sz * 1.5);
      pr.rotation.y = sx * sz * 0.9;
      motors.add(pr);
      const hub = cyl(0.08, 0.08, metal);
      hub.position.set(sx * 1.95, 0.42, sz * 1.5);
      motors.add(hub);
    }
    if (P("motor")) add("motor", "motor", motors, 0, 0, 0, [0, 1.6, 0]);
    const pro = tier("board") >= 3,
      bm = M({ color: pro ? 0x0e3d30 : 0x145c34 });
    add(
      "board",
      "board",
      new T.Mesh(new T.BoxGeometry(1.0, 0.03, 1.2), [bm, bm, pcb(13, pro), bm, bm, bm]),
      0,
      0.21,
      0,
      [0, 0.9, 0],
    );
    const g = P("chip").stats.g,
      cp = new T.Group();
    cp.add(new T.Mesh(new T.BoxGeometry(0.5, 0.06, 0.5), [dark, dark, chipTex(g), dark, dark, dark]));
    add("chip", "chip", cp, 0.05, 0.27, 0.1, [0, 1.4, 0]);
    const bt = M({
      color: 0xffffff,
      roughness: 0.5,
      map: this.tex(192, 96, (c, w, h) => {
        c.fillStyle = "#ffb454";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#15181f";
        c.fillRect(0, 0, w, 14);
        c.fillRect(0, h - 14, w, 14);
        label(c, tier("battery") + "S LiPo", w, 58, "#15181f", 26);
      }),
    });
    add(
      "battery",
      "battery",
      new T.Mesh(new T.BoxGeometry(1.1, 0.3 + tier("battery") * 0.06, 0.7), [
        dark,
        dark,
        dark,
        bt,
        dark,
        dark,
      ]),
      0,
      -0.42,
      -0.05,
      [0, -2.2, 0],
    );
    if (P("camera")) {
      const gm = new T.Group(),
        ball = new T.Mesh(new T.SphereGeometry(0.3, 24, 16), dark);
      gm.add(ball);
      const lens = cyl(0.16, 0.14, M({ color: 0x1c3558, metalness: 0.5, roughness: 0.2 }), "z");
      lens.position.z = 0.28;
      gm.add(lens);
      const ring = cyl(0.19, 0.06, metal, "z");
      ring.position.z = 0.22;
      gm.add(ring);
      add("camera", "camera", gm, 0, -0.4, 0.95, [0, -1.0, 1.5]);
    }
    const an = new T.Group();
    for (const sx of [-1, 1]) {
      const a = cyl(0.03, 1.0, dark);
      a.position.set(sx * 0.45, 0.55, -0.85);
      a.rotation.z = sx * 0.25;
      an.add(a);
      const tip = new T.Mesh(
        new T.SphereGeometry(0.07, 10, 8),
        M({ color: 0xff6b6b, emissive: 0xff6b6b, emissiveIntensity: 0.8 }),
      );
      tip.position.set(sx * 0.45 + sx * 0.12, 1.05, -0.85);
      an.add(tip);
    }
    add("antenna", "antenna", an, 0, 0.15, 0, [0, 1.2, -1.1]);
    this.finish(root, -0.5, 0.5, -0.2);
  },
  makeVR(bp) {
    // headset: front visor shell, lenses, display, board/chip/gpu in the visor, battery on the head strap
    const { T, root, P, M, box, cyl, label, add, tier, pcb, chipTex, shell, dark, metal } = this.kit(bp),
      ct = tier("case"),
      sh = shell(ct),
      W = 3.4,
      H = 1.8,
      D = 1.3;
    const strap = new T.Group(),
      sm = M({ color: 0x242a38, roughness: 0.85 });
    const band = new T.Mesh(new T.TorusGeometry(1.5, 0.12, 10, 48), sm);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1.05, 1.05, 1);
    band.position.set(0, 0.1, -1.7);
    strap.add(band);
    const cush = box(W * 0.92, H * 0.82, 0.22, M({ color: 0x15181f, roughness: 0.95 }));
    cush.position.z = -D / 2 - 0.1;
    strap.add(cush);
    const top = box(0.3, 0.08, 1.7, sm);
    top.position.set(0, 0.95, -0.75);
    strap.add(top);
    const top2 = box(0.3, 0.08, 1.7, sm);
    top2.position.set(0, 0.95, -0.75);
    strap.add(top2);
    add("back", "case", strap, 0, 0, 0, [0, 0, -2.4]);
    const vis = new T.Group(),
      sh2 = box(W, H, D, sh);
    sh2.position.z = 0.1;
    vis.add(sh2);
    const brand = M({
      color: 0xffffff,
      map: this.tex(256, 64, (c, w, h) => {
        c.fillStyle = "#111620";
        c.fillRect(0, 0, w, h);
        label(c, "GARAGE VR", w, 42, "#ffb454", 28);
      }),
    });
    const gl2 = box(W * 0.94, H * 0.72, 0.05, M({ color: 0x0b0e14, metalness: 0.8, roughness: 0.12 }));
    gl2.position.set(0, 0.05, D / 2 + 0.13);
    vis.add(gl2);
    const bd = box(1.3, 0.26, 0.02, [dark, dark, dark, dark, brand, dark]);
    bd.position.set(0, -H * 0.37, D / 2 + 0.11);
    vis.add(bd);
    for (const sx of [-1, 1]) {
      const cam = cyl(0.09, 0.06, M({ color: 0x39ff88, emissive: 0x39ff88, emissiveIntensity: 0.5 }), "z");
      cam.position.set(sx * 1.45, 0.55, D / 2 + 0.17);
      vis.add(cam);
    }
    add("front", "case", vis, 0, 0, 0.8, [0, 0, 2.4]);
    if (P("screen")) {
      const sc = M({
        color: 0x000000,
        emissive: 0xffffff,
        emissiveIntensity: 0.9,
        emissiveMap: this.tex(256, 128, (c, w, h) => {
          const gr = c.createLinearGradient(0, 0, w, 0);
          gr.addColorStop(0, "#1b2b5a");
          gr.addColorStop(1, "#5a1b5a");
          c.fillStyle = gr;
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#5be3a1";
          c.lineWidth = 2;
          for (let i = 0; i < 9; i++) {
            c.beginPath();
            c.moveTo(0, h - i * i * 1.6);
            c.lineTo(w, h - i * i * 1.6);
            c.stroke();
          }
          for (let i = -6; i < 7; i++) {
            c.beginPath();
            c.moveTo(w / 2 + i * 8, h * 0.55);
            c.lineTo(w / 2 + i * 38, h);
            c.stroke();
          }
        }),
      });
      add(
        "screen",
        "screen",
        new T.Mesh(new T.BoxGeometry(W * 0.8, H * 0.6, 0.04), [dark, dark, dark, dark, sc, dark]).rotateY(
          Math.PI,
        ),
        0,
        0,
        -0.2,
        [0, 0, -0.9],
      );
    }
    if (P("lens")) {
      const lz = new T.Group();
      for (const sx of [-1, 1]) {
        const rg = cyl(0.52, 0.14, tier("lens") >= 2 ? metal : dark, "z");
        rg.position.set(sx * 0.8, 0, 0);
        lz.add(rg);
        const gl = cyl(
          0.44,
          0.16,
          M({ color: 0x1c3558, metalness: 0.3, roughness: 0.08, transparent: true, opacity: 0.85 }),
          "z",
        );
        gl.position.set(sx * 0.8, 0, 0.02);
        lz.add(gl);
        const gh = cyl(0.1, 0.17, M({ color: 0xffffff, transparent: true, opacity: 0.5 }), "z");
        gh.position.set(sx * 0.8 - 0.12, 0.14, 0.04);
        lz.add(gh);
      }
      add("lens", "lens", lz, 0, 0, 0.35, [0, 0, 1.2]);
    }
    const pro = tier("board") >= 3,
      bm = M({ color: pro ? 0x0e3d30 : 0x145c34 });
    add(
      "board",
      "board",
      new T.Mesh(new T.BoxGeometry(W * 0.7, H * 0.55, 0.03), [bm, bm, bm, bm, pcb(17, pro), bm]),
      0,
      0,
      0.55,
      [0, 0, 0.1],
    );
    const g = P("chip").stats.g,
      cp = new T.Group();
    cp.add(new T.Mesh(new T.BoxGeometry(0.55, 0.55, 0.06), [dark, dark, dark, dark, chipTex(g), dark]));
    add("chip", "chip", cp, -0.9, 0.4, 0.6, [-0.5, 0.5, 0.8]);
    if (P("gpu")) {
      const gp = new T.Group(),
        fans = tier("gpu");
      gp.add(box(1.1, 0.6, 0.05, M({ color: 0x1b3f8a, roughness: 0.5 })));
      const sh3 = box(
        1.0,
        0.5,
        0.14,
        M({ color: fans >= 3 ? 0x7a1f2a : 0x1f2a44, roughness: 0.45, metalness: 0.4 }),
      );
      sh3.position.z = 0.09;
      gp.add(sh3);
      for (let i = 0; i < Math.min(2, fans); i++) {
        const f = cyl(0.16, 0.03, dark, "z");
        f.position.set(-0.25 + i * 0.5, 0, 0.17);
        gp.add(f);
      }
      add("gpu", "gpu", gp, 0.75, -0.15, 0.6, [0.6, -0.5, 0.8]);
    }
    const bt = M({
      color: 0xffffff,
      roughness: 0.5,
      map: this.tex(192, 96, (c, w, h) => {
        c.fillStyle = "#232a38";
        c.fillRect(0, 0, w, h);
        c.strokeStyle = "#9fb0cc";
        c.lineWidth = 4;
        c.strokeRect(4, 4, w - 8, h - 8);
        c.fillStyle = "#5be3a1";
        for (let i = 0; i < tier("battery") + 1; i++) c.fillRect(16 + i * 40, 24, 32, h - 48);
      }),
    });
    add(
      "battery",
      "battery",
      new T.Mesh(new T.BoxGeometry(1.5, 0.7, 0.4), [dark, dark, dark, dark, dark, bt]).rotateY(0),
      0,
      0.1,
      -3.3,
      [0, 0, -1.6],
    );
    this.finish(root, -0.2, 0.1, -0.2);
  },
  makeLaptop(bp) {
    // clamshell: base tray + deck + keyboard, hinged lid with bezel and screen
    const T = THREE,
      root = (this.root = new T.Group());
    this.parts = [];
    const P = (sl) => bp[sl] && PART[bp[sl]],
      tex = (w, h, d) => this.tex(w, h, d),
      gold = "#e8c25a";
    const M = (o) => new T.MeshStandardMaterial(o),
      box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
    const label = (g, txt, w, y, col, size) => {
      g.fillStyle = col;
      g.font = `700 ${size}px monospace`;
      g.textAlign = "center";
      g.fillText(txt, w / 2, y);
    };
    const add = (key, slot, g, x, y, z, off) => {
      g.position.set(x, y, z);
      g.traverse((o) => {
        o.userData.slot = slot;
      });
      root.add(g);
      this.parts.push({ key, slot, id: bp[slot], g, off, base: g.position.clone() });
      return g;
    };
    const W = 3.4,
      Dp = 2.3,
      Ll = 2.2,
      tilt = -0.22,
      hy = 0.1,
      hz = -Dp / 2,
      ct = tierOf(P("case"));
    const shell = () =>
        M(
          ct >= 2
            ? { color: 0xc3ccdb, metalness: 0.6, roughness: 0.32 }
            : { color: 0x7d889e, metalness: 0.15, roughness: 0.5 },
        ),
      dark = M({ color: 0x101419, roughness: 0.5, metalness: 0.3 });
    const lidPos = (y, z) => [
      0,
      hy + y * Math.cos(tilt) - z * Math.sin(tilt),
      hz + y * Math.sin(tilt) + z * Math.cos(tilt),
    ];

    const tray = new T.Group(),
      fl = box(W, 0.05, Dp, shell());
    fl.position.y = -0.085;
    tray.add(fl);
    for (const [w, h, d, x, z] of [
      [W, 0.2, 0.06, 0, Dp / 2 - 0.03],
      [W, 0.2, 0.06, 0, -Dp / 2 + 0.03],
      [0.06, 0.2, Dp, W / 2 - 0.03, 0],
      [0.06, 0.2, Dp, -W / 2 + 0.03, 0],
    ]) {
      const wl = box(w, h, d, shell());
      wl.position.set(x, 0, z);
      tray.add(wl);
    }
    add("back", "case", tray, 0, 0, 0, [0, -1.3, 0]);

    const kw = W * 0.84,
      kd = Dp * 0.46,
      kz = -0.18,
      front = new T.Group(),
      kf = kz - kd / 2,
      kb = kz + kd / 2; // keyboard hole z-range
    for (const [w, d, x, z] of [
      [W, kf + Dp / 2, 0, (kf - Dp / 2) / 2],
      [W, Dp / 2 - kb, 0, (kb + Dp / 2) / 2],
      [(W - kw) / 2, kd, -(W + kw) / 4, kz],
      [(W - kw) / 2, kd, (W + kw) / 4, kz],
    ]) {
      const b = box(w, 0.04, d, shell());
      b.position.set(x, 0.1, z);
      front.add(b);
    }
    const tp = box(1.0, 0.045, 0.4, M({ color: 0x2b3140, roughness: 0.4, metalness: 0.3 }));
    tp.position.set(0, 0.105, Dp / 2 - 0.3);
    front.add(tp);
    const lidShell = new T.Group(),
      sw = W * 0.88,
      sh = Ll * 0.84,
      back = box(W, Ll, 0.06, shell());
    back.position.set(0, Ll / 2, -0.05);
    lidShell.add(back);
    for (const y of [Ll - (Ll - sh) / 4, (Ll - sh) / 4]) {
      const b = box(W, (Ll - sh) / 2, 0.08, shell());
      b.position.set(0, y, 0);
      lidShell.add(b);
    }
    for (const x of [-1, 1]) {
      const b = box((W - sw) / 2, sh, 0.08, shell());
      b.position.set((x * (W + sw)) / 4, Ll / 2, 0);
      lidShell.add(b);
    }
    lidShell.rotation.x = tilt;
    lidShell.position.set(0, hy, hz);
    front.add(lidShell);
    add("front", "case", front, 0, 0, 0, [0, 1.5, 0]);

    if (P("screen")) {
      const lab = `${t("one.laptop").toUpperCase()} Mk${tierOf(P("screen"))}`;
      const sc = M({
        color: 0x000000,
        emissive: 0xffffff,
        emissiveIntensity: 0.9,
        emissiveMap: tex(256, 160, (g, w, h) => {
          g.fillStyle = "#06201f";
          g.fillRect(0, 0, w, h);
          label(g, lab, w, 70, "#5be3a1", 24);
          label(g, "GARAGE BYTE '95", w, 100, "#5be3a1", 16);
          g.fillRect(24, 124, w - 48, 8);
          g.fillStyle = "#ffb454";
          g.fillRect(24, 124, (w - 48) * 0.5, 8);
        }),
      });
      const scr = new T.Mesh(new T.BoxGeometry(sw, sh, 0.03), [dark, dark, dark, dark, sc, dark]);
      scr.rotation.x = tilt;
      const sp = lidPos(Ll / 2, 0);
      add("screen", "screen", scr, 0, sp[1], sp[2], [0, 0.9, 1.9]);
    }

    const pro = tierOf(P("board")) >= 3,
      pcb = M({
        color: 0xffffff,
        roughness: 0.55,
        map: tex(256, 256, (g, w, h) => {
          g.fillStyle = pro ? "#14604a" : "#1b7a45";
          g.fillRect(0, 0, w, h);
          let sd = 5;
          const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
          g.strokeStyle = pro ? gold : "#8fdba8";
          g.fillStyle = gold;
          g.lineWidth = 3;
          g.lineCap = "round";
          for (let i = 0; i < 26; i++) {
            let x = rnd() * w,
              y = rnd() * h;
            g.beginPath();
            g.moveTo(x, y);
            for (let k = 0; k < 3; k++) {
              if (k % 2) y += (rnd() - 0.5) * 150;
              else x += (rnd() - 0.5) * 150;
              g.lineTo(x, y);
            }
            g.stroke();
            g.beginPath();
            g.arc(x, y, 5, 0, 6.3);
            g.fill();
          }
        }),
      }),
      edge = M({ color: pro ? 0x0e3d30 : 0x145c34 });
    add(
      "board",
      "board",
      new T.Mesh(new T.BoxGeometry(W * 0.9, 0.03, Dp * 0.86), [edge, edge, pcb, edge, edge, edge]),
      0,
      -0.04,
      0,
      [0, -0.2, 0],
    );

    if (P("battery")) {
      const n = tierOf(P("battery")),
        bt = M({
          color: 0xffffff,
          roughness: 0.5,
          map: tex(192, 128, (g, w, h) => {
            g.fillStyle = "#232a38";
            g.fillRect(0, 0, w, h);
            g.strokeStyle = "#9fb0cc";
            g.lineWidth = 5;
            g.strokeRect(5, 5, w - 10, h - 10);
            g.fillStyle = "#5be3a1";
            for (let i = 0; i < n + 1; i++) g.fillRect(20 + i * 38, 34, 30, h - 68);
          }),
        }),
        bs = M({ color: 0x3a4356, metalness: 0.6, roughness: 0.4 });
      add(
        "battery",
        "battery",
        new T.Mesh(new T.BoxGeometry(1.5, 0.1, 0.75), [bs, bs, bt, bs, bs, bs]),
        -W * 0.22,
        0.03,
        Dp * 0.26,
        [0, 0.5, 0.6],
      );
    }
    const g3 = P("chip").stats.g,
      cp = new T.Group(),
      cb = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(128, 128, (c, w, h) => {
          c.fillStyle = "#15181f";
          c.fillRect(0, 0, w, h);
          label(c, "G" + g3, w, 62, "#ffb454", 38);
          label(c, "CPU", w, 98, "#9fb0cc", 22);
        }),
      });
    cp.add(new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.06), [dark, dark, dark, dark, cb, dark]));
    cp.rotation.x = -Math.PI / 2;
    add("chip", "chip", cp, W * 0.2, 0, -Dp * 0.16, [0.4, 1.0, 0]);
    const mb = P("memory").stats.mb,
      mm = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(256, 128, (c, w, h) => {
          c.fillStyle = "#2a5fb0";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#15181f";
          c.fillRect(20, 14, 90, 56);
          c.fillRect(140, 14, 90, 56);
          label(c, mb >= 1024 ? mb / 1024 + "GB" : mb + "MB", w, 106, "#dbe7ff", 26);
        }),
      }),
      ms = M({ color: 0x1d4688 });
    add(
      "memory",
      "memory",
      new T.Mesh(new T.BoxGeometry(0.8, 0.04, 0.32), [ms, ms, mm, ms, ms, ms]),
      -W * 0.22,
      0,
      -Dp * 0.2,
      [-0.3, 1.1, 0],
    );

    if (P("keyboard")) {
      const km = M({
        color: 0xffffff,
        roughness: 0.6,
        map: tex(256, 96, (c, w, h) => {
          c.fillStyle = "#15181f";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#c9d2e3";
          for (let r = 0; r < 4; r++)
            for (let k = 0; k < 14; k++) c.fillRect(8 + k * 17.2, 8 + r * 21, 14, 16);
        }),
      });
      add(
        "keyboard",
        "keyboard",
        new T.Mesh(new T.BoxGeometry(kw, 0.05, kd), [dark, dark, km, dark, dark, dark]),
        0,
        0.095,
        kz,
        [0, 1.0, 0.9],
      );
    }
    root.rotation.y = -0.45;
    root.position.y = -1.7 + 0.11;
    this.scene.add(root);
    this.hl();
  },
  makeGeneric(bp, cat) {
    const T = THREE,
      root = (this.root = new T.Group());
    this.parts = [];
    const [W, H] = this.DIMS[cat],
      P = (sl) => bp[sl] && PART[bp[sl]],
      tex = (w, h, d) => this.tex(w, h, d),
      gold = "#e8c25a";
    const M = (o) => new T.MeshStandardMaterial(o),
      box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
    const cyl = (r, len, m) => {
      const c = new T.Mesh(new T.CylinderGeometry(r, r, len, 24), m);
      c.rotation.x = Math.PI / 2;
      return c;
    };
    const add = (key, slot, g, x, y, z, off) => {
      g.position.set(x, y, z);
      g.traverse((o) => {
        o.userData.slot = slot;
      });
      root.add(g);
      this.parts.push({ key, slot, id: bp[slot], g, off, base: g.position.clone() });
    };
    const caseMat = () =>
      M(
        tierOf(P("case")) >= 2
          ? { color: 0xc3ccdb, metalness: 0.6, roughness: 0.32 }
          : { color: 0x4a7bd0, metalness: 0.1, roughness: 0.45 },
      );
    const dark = M({ color: 0x101419, roughness: 0.5, metalness: 0.3 }),
      glass = M({ color: 0x1a2a44, metalness: 0.9, roughness: 0.1 }),
      pin = M({ color: 0xc9d2e3, metalness: 0.8, roughness: 0.3 });
    const label = (g, txt, w, y, col, size) => {
      g.fillStyle = col;
      g.font = `700 ${size}px monospace`;
      g.textAlign = "center";
      g.fillText(txt, w / 2, y);
    };

    // case: back tray + front bezel
    const back = new T.Group();
    back.add(box(W, H, 0.1, caseMat()));
    for (const [w, h, x, y] of [
      [W, 0.08, 0, H / 2 - 0.04],
      [W, 0.08, 0, -H / 2 + 0.04],
      [0.08, H, W / 2 - 0.04, 0],
      [0.08, H, -W / 2 + 0.04, 0],
    ]) {
      const wl = box(w, h, 0.52, caseMat());
      wl.position.set(x, y, 0.26);
      back.add(wl);
    }
    if (cat === "camera") {
      // top shutter button, viewfinder hump and a side grip
      const bt = box(0.28, 0.1, 0.22, pin);
      bt.position.set(W * 0.3, H / 2 + 0.05, 0.3);
      back.add(bt);
      const vf = box(0.55, 0.22, 0.3, caseMat());
      vf.position.set(-W * 0.22, H / 2 + 0.1, 0.3);
      back.add(vf);
      const gr = box(W * 0.2, H * 0.86, 0.34, M({ color: 0x1a1f2b, roughness: 0.9 }));
      gr.position.set(W / 2 - 0.02, 0, 0.34);
      back.add(gr);
    }
    add("back", "case", back, 0, 0, -0.3, [0, 0, -2.2]);
    const hasScr = !!P("screen"),
      lap = cat === "laptop",
      sw = W * 0.84,
      sh = lap ? H * 0.5 : H * 0.72,
      sy = lap ? H * 0.2 : 0,
      front = new T.Group();
    if (hasScr) {
      const tb = H / 2 - (sy + sh / 2),
        bb = H / 2 + (sy - sh / 2),
        sb = (W - sw) / 2;
      for (const [w, h, x, y] of [
        [W, tb, 0, H / 2 - tb / 2],
        [W, bb, 0, -H / 2 + bb / 2],
        [sb, sh, -W / 2 + sb / 2, sy],
        [sb, sh, W / 2 - sb / 2, sy],
      ]) {
        const b = box(w, h, 0.08, caseMat());
        b.position.set(x, y, 0);
        front.add(b);
      }
    } else {
      front.add(box(W, H, 0.08, caseMat()));
      if (cat === "pc")
        for (let i = 0; i < 6; i++) {
          const v = box(W * 0.6, 0.05, 0.02, dark);
          v.position.set(0, H * 0.25 - i * 0.14, 0.05);
          front.add(v);
        }
    }
    if (hasScr && (cat === "phone" || cat === "tablet")) {
      // speaker slit + front camera / home button
      const ty = H / 2 - (H / 2 - (sy + sh / 2)) / 2,
        by = -H / 2 + (H / 2 + (sy - sh / 2)) / 2,
        sp = box(W * 0.24, 0.03, 0.02, dark);
      sp.position.set(0, ty, 0.05);
      front.add(sp);
      if (cat === "tablet") {
        const cm = cyl(0.035, 0.02, dark);
        cm.position.set(W * 0.2, ty, 0.05);
        front.add(cm);
      } else {
        const hb = cyl(0.07, 0.02, M({ color: 0x2b3140, metalness: 0.5, roughness: 0.4 }));
        hb.position.set(0, by, 0.05);
        front.add(hb);
      }
    }
    add("front", "case", front, 0, 0, 0.2, [0, 0, 2.6]);

    // screen
    if (hasScr) {
      const lab = `${t("one." + cat).toUpperCase()} Mk${tierOf(P("screen"))}`;
      const sc = M({
        color: 0x000000,
        emissive: 0xffffff,
        emissiveIntensity: 0.9,
        emissiveMap: tex(256, 192, (g, w, h) => {
          g.fillStyle = "#06201f";
          g.fillRect(0, 0, w, h);
          label(g, lab, w, 80, "#5be3a1", 24);
          label(g, "GARAGE BYTE '95", w, 112, "#5be3a1", 16);
          g.fillRect(24, 140, w - 48, 8);
          g.fillStyle = "#ffb454";
          g.fillRect(24, 140, (w - 48) * 0.5, 8);
        }),
      });
      add(
        "screen",
        "screen",
        new T.Mesh(new T.BoxGeometry(sw, sh, 0.05), [dark, dark, dark, dark, sc, dark]),
        0,
        sy,
        0.13,
        [0, 0, 1.8],
      );
    }

    // board
    const pro = tierOf(P("board")) >= 3,
      pcb = M({
        color: 0xffffff,
        roughness: 0.55,
        map: tex(256, 256, (g, w, h) => {
          g.fillStyle = pro ? "#14604a" : "#1b7a45";
          g.fillRect(0, 0, w, h);
          let sd = 11;
          const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
          g.strokeStyle = pro ? gold : "#8fdba8";
          g.fillStyle = gold;
          g.lineWidth = 3;
          g.lineCap = "round";
          for (let i = 0; i < 24; i++) {
            let x = rnd() * w,
              y = rnd() * h;
            g.beginPath();
            g.moveTo(x, y);
            for (let k = 0; k < 3; k++) {
              if (k % 2) y += (rnd() - 0.5) * 150;
              else x += (rnd() - 0.5) * 150;
              g.lineTo(x, y);
            }
            g.stroke();
            g.beginPath();
            g.arc(x, y, 5, 0, 6.3);
            g.fill();
          }
        }),
      }),
      edge = M({ color: pro ? 0x0e3d30 : 0x145c34 });
    add(
      "board",
      "board",
      new T.Mesh(new T.BoxGeometry(W * 0.86, H * 0.86, 0.05), [edge, edge, edge, edge, pcb, edge]),
      0,
      0,
      -0.04,
      [0, 0, 0],
    );

    // battery
    if (P("battery")) {
      const n = tierOf(P("battery")),
        bt = M({
          color: 0xffffff,
          roughness: 0.5,
          map: tex(192, 128, (g, w, h) => {
            g.fillStyle = "#232a38";
            g.fillRect(0, 0, w, h);
            g.strokeStyle = "#9fb0cc";
            g.lineWidth = 5;
            g.strokeRect(5, 5, w - 10, h - 10);
            g.fillStyle = "#5be3a1";
            for (let i = 0; i < n + 1; i++) g.fillRect(20 + i * 38, 34, 30, h - 68);
          }),
        }),
        bs = M({ color: 0x3a4356, metalness: 0.6, roughness: 0.4 });
      add(
        "battery",
        "battery",
        new T.Mesh(new T.BoxGeometry(W * 0.66, H * 0.42, 0.13), [bs, bs, bs, bs, bt, bs]),
        0,
        -H * 0.05,
        -0.17,
        [0, 0, -1.1],
      );
    }

    // chip + memory
    const chip = new T.Group(),
      g = P("chip").stats.g,
      cb = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(128, 128, (c, w, h) => {
          c.fillStyle = "#15181f";
          c.fillRect(0, 0, w, h);
          label(c, "G" + g, w, 62, "#ffb454", 34);
          label(c, "CPU", w, 96, "#9fb0cc", 20);
        }),
      });
    chip.add(new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.08), [dark, dark, dark, dark, cb, dark]));
    for (const [w, h, x, y] of [
      [0.56, 0.04, 0, 0.27],
      [0.56, 0.04, 0, -0.27],
      [0.04, 0.56, 0.27, 0],
      [0.04, 0.56, -0.27, 0],
    ]) {
      const l = box(w, h, 0.02, pin);
      l.position.set(x, y, -0.03);
      chip.add(l);
    }
    add("chip", "chip", chip, W * 0.2, H * 0.12, 0.025, [0.7, 0.3, 1.2]);
    const mb = P("memory").stats.mb,
      mm = M({
        color: 0xffffff,
        roughness: 0.5,
        map: tex(256, 128, (c, w, h) => {
          c.fillStyle = "#2a5fb0";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#15181f";
          c.fillRect(20, 14, 90, 56);
          c.fillRect(140, 14, 90, 56);
          label(c, mb >= 1024 ? mb / 1024 + "GB" : mb + "MB", w, 104, "#dbe7ff", 26);
          c.fillStyle = gold;
          for (let x = 8; x < w - 8; x += 12) c.fillRect(x, h - 14, 8, 14);
        }),
      }),
      ms = M({ color: 0x1d4688 });
    add(
      "memory",
      "memory",
      new T.Mesh(new T.BoxGeometry(0.7, 0.28, 0.04), [ms, ms, ms, ms, mm, ms]),
      -W * 0.2,
      H * 0.12,
      0.005,
      [-0.7, 0.3, 1.2],
    );

    // category-specific modules
    if (P("camera")) {
      const c = new T.Group();
      c.add(cyl(0.2, 0.12, dark), cyl(0.11, 0.14, glass));
      add("camera", "camera", c, W / 2 - 0.45, H / 2 - 0.45, -0.4, [0, 0, -1.8]);
    }
    if (P("lens")) {
      const L = Math.min(W, H) * 0.27,
        c = new T.Group();
      c.add(cyl(L, 0.5, dark), cyl(L * 0.65, 0.52, glass));
      add("lens", "lens", c, W * 0.1, -0.05, 0.5, [0, 0, 2.8]);
    }
    if (P("sensor")) {
      const sm = M({
        color: 0xffffff,
        roughness: 0.4,
        map: tex(128, 128, (c, w, h) => {
          c.fillStyle = "#0d2a1a";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#5be3a1";
          c.lineWidth = 2;
          for (let i = 8; i < w; i += 16) {
            c.beginPath();
            c.moveTo(i, 0);
            c.lineTo(i, h);
            c.moveTo(0, i);
            c.lineTo(w, i);
            c.stroke();
          }
        }),
      });
      add(
        "sensor",
        "sensor",
        new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.04), [dark, dark, dark, dark, sm, dark]),
        -W * 0.22,
        -H * 0.2,
        0.03,
        [-0.8, -0.5, 1.5],
      );
    }
    if (P("antenna"))
      add("antenna", "antenna", box(0.09, 0.5, 0.09, pin), W / 2 - 0.25, H / 2 + 0.18, 0, [0, 1.4, 0]);
    if (P("keyboard")) {
      const km = M({
        color: 0xffffff,
        roughness: 0.6,
        map: tex(256, 96, (c, w, h) => {
          c.fillStyle = "#15181f";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#c9d2e3";
          for (let r = 0; r < 4; r++)
            for (let k = 0; k < 14; k++) c.fillRect(8 + k * 17.2, 8 + r * 21, 14, 16);
        }),
      });
      add(
        "keyboard",
        "keyboard",
        new T.Mesh(new T.BoxGeometry(W * 0.8, H * 0.24, 0.05), [dark, dark, dark, dark, km, dark]),
        0,
        -H * 0.31,
        0.26,
        [0, -0.8, 2.9],
      );
    }
    if (P("gpu")) {
      const c = new T.Group();
      c.add(
        box(1.3, 0.45, 0.12, M({ color: 0x1f2a44, roughness: 0.5 })),
        ...[-0.35, 0.35].map((x) => {
          const f = cyl(0.16, 0.06, dark);
          f.position.set(x, 0, 0.08);
          return f;
        }),
      );
      add("gpu", "gpu", c, 0, -H * 0.25, 0.06, [0, -0.7, 1.5]);
    }
    if (P("psu"))
      add(
        "psu",
        "psu",
        box(W * 0.7, H * 0.2, 0.34, M({ color: 0x8a94a8, metalness: 0.7, roughness: 0.35 })),
        0,
        -H * 0.38,
        -0.13,
        [0, -0.9, -1.5],
      );
    root.rotation.y = -0.35;
    root.position.y = -1.7 + H / 2;
    this.scene.add(root);
    this.hl();
  },

  /* ---------- selection ---------- */
  hl() {
    for (const p of this.parts)
      p.g.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of [].concat(o.material)) {
          m.userData.e0 ??= { c: m.emissive.clone(), i: m.emissiveIntensity };
          const on = p.slot === this.sel;
          if (on) {
            m.emissive.set(m.emissiveMap ? 0xffffff : 0xffb454);
            m.emissiveIntensity = m.emissiveMap ? 1.7 : 0.38;
          } else {
            m.emissive.copy(m.userData.e0.c);
            m.emissiveIntensity = m.userData.e0.i;
          }
        }
      });
  },
  choose(slot) {
    this.sel = slot === this.sel ? null : slot;
    this.hl();
    this.info();
    this.kick();
    if (this.sel) $("#labInfo")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  },
  info() {
    const el = $("#labInfo");
    if (!el) return;
    const p = this.parts.find((x) => x.slot === this.sel);
    el.innerHTML = p
      ? `<div class="infocard"><div class="pic">${ICON[p.slot](PART[p.id], 44)}</div><div class="info"><b>${partName(PART[p.id])}</b><div class="muted">${t("role." + p.slot)}</div></div><span class="price">${fmt(PART[p.id].price)}</span></div>`
      : `<p class="muted" style="margin-top:10px">${t("l.hint")}</p>`;
  },

  /* ---------- input ---------- */
  bind(el) {
    const ptr = new Map();
    let down = null,
      pinch = 1;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
      dist = () => {
        const [a, b] = [...ptr.values()];
        return Math.hypot(a.x - b.x, a.y - b.y) || 1;
      };
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.goal = null;
      if (ptr.size === 1) down = { t: performance.now(), moved: 0 };
      else {
        down = null;
        pinch = dist();
      }
    });
    el.addEventListener("pointermove", (e) => {
      const p = ptr.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (ptr.size === 1) {
        this.cam.theta -= dx * 0.008;
        this.cam.phi = clamp(this.cam.phi - dy * 0.008, 0.3, 2.84);
        if (down) down.moved += Math.abs(dx) + Math.abs(dy);
      } else if (ptr.size === 2) {
        const d = dist();
        this.cam.r = clamp((this.cam.r * pinch) / d, 3.5, 16);
        pinch = d;
      }
      this.kick();
    });
    const up = (e) => {
      if (
        ptr.size === 1 &&
        down &&
        down.moved < 6 &&
        performance.now() - down.t < 600 &&
        e.type === "pointerup"
      )
        this.tap(e);
      ptr.delete(e.pointerId);
      down = null;
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.goal = null;
        this.cam.r = clamp(this.cam.r * Math.exp(e.deltaY * 0.001), 3.5, 16);
        this.kick();
      },
      { passive: false },
    );
  },
  tap(e) {
    const b = this.r.domElement.getBoundingClientRect();
    this.ray.setFromCamera(
      { x: ((e.clientX - b.left) / b.width) * 2 - 1, y: -((e.clientY - b.top) / b.height) * 2 + 1 },
      this.camera,
    );
    const hit = this.ray.intersectObjects(this.root.children, true)[0];
    if (hit) this.choose(hit.object.userData.slot);
    else if (this.sel) this.choose(this.sel);
  },
  toggle() {
    this.eGoal = this.eGoal > 0.5 ? 0 : 1;
    this.kick();
  },
  reset() {
    const d = this.DEF;
    this.goal = {
      theta: d.theta + Math.PI * 2 * Math.round((this.cam.theta - d.theta) / (Math.PI * 2)),
      phi: d.phi,
      r: d.r,
    };
    this.kick();
  },

  /* ---------- render loop (on demand) ---------- */
  sync() {
    const s = $("#exp"),
      v = $("#expv"),
      b = $("#labToggle"),
      pct = Math.round(this.e * 100);
    if (s && document.activeElement !== s) s.value = Math.round(this.eGoal * 100);
    if (s && document.activeElement === s) this.eGoal = +s.value / 100;
    if (v) v.textContent = pct + "%";
    if (b) b.textContent = t(this.eGoal > 0.5 ? "l.assemble" : "l.disassemble");
  },
  kick() {
    if (!this.raf && this.r) this.raf = requestAnimationFrame(() => this.frame());
  },
  frame() {
    this.raf = 0;
    if (!this.r.domElement.isConnected) return;
    let busy = false;
    const d = this.eGoal - this.e;
    if (Math.abs(d) > 0.001) {
      this.e += d * 0.22;
      busy = true;
      this.sync();
    } else if (d) {
      this.e = this.eGoal;
      this.sync();
    }
    const k = this.e * this.e * (3 - 2 * this.e);
    for (const p of this.parts) {
      const o = p.off ?? this.OFF[p.key];
      p.g.position.set(p.base.x + o[0] * k, p.base.y + o[1] * k, p.base.z + o[2] * k);
    }
    if (this.goal) {
      let moving = false;
      for (const a of ["theta", "phi", "r"]) {
        const dd = this.goal[a] - this.cam[a];
        this.cam[a] += dd * 0.15;
        if (Math.abs(dd) > 0.003) moving = true;
      }
      if (moving) busy = true;
      else {
        Object.assign(this.cam, this.goal);
        this.goal = null;
      }
    }
    const { theta, phi } = this.cam,
      r = this.cam.r * (1 + 0.32 * k);
    this.camera.position.set(
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.cos(theta),
    );
    this.camera.lookAt(0, -0.35, 0);
    this.r.render(this.scene, this.camera);
    if (busy) this.kick();
  },
};
