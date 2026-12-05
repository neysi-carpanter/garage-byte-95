"use strict";
/* =====================================================================
   ACTIONS & INIT
   ===================================================================== */
const setCat = (c) => {
  S.cat = c;
  S.bp = S.bps[c];
};
const ACTIONS = {
  cat: (v) => {
    setCat(v);
    renderView();
  },
  cloud: () => Cloud.open(),
  newgame: async () => {
    if (!confirm(t("ui.newConfirm"))) return;
    clearTimeout(saveTimer);
    clearTimeout(Cloud.t);
    const d = Cloud.doc;
    Cloud.state = "off";
    try {
      localStorage.removeItem(LS_SAVE);
    } catch (e) {}
    try {
      if (d) await d.delete();
    } catch (e) {}
    location.reload();
  },
  research: (v, el) => {
    const a = AUTO.find((x) => x.id === v),
      p = PART[v],
      cost = a ? a.cost : p && researchCost(p);
    if (!cost || S.tech[v] || S.balance < cost || !isOpenNode(v)) return;
    S.balance -= cost;
    S.tech[v] = true;
    pushLog("log.res", { name: a ? t("ab." + a.id) : partName(p), v: fmt(cost) });
    tone(SND.tech);
    fxEl(el, "−" + fmt(cost), "loss");
    checkAch();
    updateStatus();
    renderView();
  },
  tab: (v) => {
    S.tab = v;
    resetPan = true;
    renderView();
  },
  autoToggle: (v) => {
    if (!S.tech[v]) return;
    S.auto.on[v] = !S.auto.on[v];
    renderView();
  },
  autoSet: (v) => {
    const [k, d] = v.split("|");
    S.auto[k] =
      k === "batch"
        ? Math.min(20, Math.max(1, S.auto.batch + +d))
        : Math.min(5000, Math.max(0, S.auto.reserve + +d));
    renderView();
  },
  notify: () => {
    S.notify = !S.notify;
    updateStatus();
    saveSoon();
  },
  evt: (v) => evtResolve(+v),
  hintClose: () => {
    S.hintOff = true;
    updateHint();
    saveSoon();
  },
  lang: (v) => {
    applyLang(v);
    const g = $("#gate");
    if (!g.hidden) {
      g.classList.add("hide");
      setTimeout(() => {
        g.hidden = true;
      }, 500);
    }
  },
  speed: (v) => {
    if (!Shift.run) setSpeed(+v);
  },
  skip: () => {
    if (Shift.run) return;
    for (let i = 0; i < 7; i++) advanceDay();
    renderView();
  },
  sound: () => {
    S.sound = !S.sound;
    Music.sync();
    updateStatus();
  },
  music: () => {
    S.music = !S.music;
    if (S.music && !S.sound) S.sound = true;
    Music.sync();
    updateStatus();
    saveSoon();
  },
  nav: (v) => {
    if (!Shift.run) go(v);
  },
  shopCat: (v) => {
    S.shopCat = v;
    if (isUnlocked(CAT[v])) setCat(v);
    renderView();
  },
  cart: (v) => {
    const [id, d] = v.split("|");
    if (!unlockedPart(PART[id])) return;
    S.cart[id] = Math.max(0, (S.cart[id] || 0) + +d);
    if (!S.cart[id]) delete S.cart[id];
    renderView();
  },
  cartClear: () => {
    S.cart = {};
    renderView();
  },
  buy: (v, el) => {
    buyParts(el);
    updateStatus();
    renderView();
  },
  bp: (v) => {
    const [s, id] = v.split("|");
    S.bp[s] = id || null;
    renderView();
  },
  build: (v, el) => {
    build(v, el);
    renderView();
  },
  price: (v) => {
    const [sig, d] = v.split("|"),
      m = S.models[sig];
    m.price = Math.max(minPrice(m), m.price + +d);
    renderView();
  },
  sell: (v, el) => {
    spotSell(S.models[v], 1, el);
    updateStatus();
    renderView();
  },
  advert: (v, el) => {
    const c = adCost();
    if (S.ad > 0 || S.balance < c) return;
    S.balance -= c;
    S.ad = 14;
    S.hype = Math.min(100, S.hype + 12);
    pushLog("log.ad", { v: fmt(c) });
    tone(SND.cash);
    fxEl(el, "−" + fmt(c), "loss");
    updateStatus();
    renderView();
  },
  hawk: (v, el) => {
    spotSell(S.models[v], 5, el);
    advanceDay();
    updateStatus();
    renderView();
  },
  list: (v) => {
    const m = S.models[v];
    m.listed = 0;
    m.listed = Math.min(m.qty, LOC(S.location).shelf - totalListed());
    renderView();
  },
  pull: (v) => {
    S.models[v].listed = 0;
    renderView();
  },
  move: (v, el) => {
    const l = LOC(v);
    if (S.balance < l.rent) return;
    const nm = Object.values(CFG.expenses).reduce((a, b) => a + b, 0) + l.rent + salaryOf();
    if (S.grace <= 0 && S.balance - l.rent < nm && !confirm(t("move.warn", { v: fmt(nm) }))) return;
    S.balance -= l.rent;
    S.location = v;
    fitShelf();
    Scene.walkers = [];
    if (v === "garage" && S.staff) {
      S.staff = null;
      pushLog("staff.dismissed");
    }
    pushLog("log.moved", { locId: v, v: fmt(l.rent) });
    if (l.rent) fxEl(el, "−" + fmt(l.rent), "loss");
    updateStatus();
    renderView();
  },
  bpNext: (s) => {
    const ids = [
      ...(isOpt(s) ? [null] : []),
      ...partsOf(s)
        .filter(unlockedPart)
        .map((p) => p.id),
    ];
    S.bp[s] = ids[(ids.indexOf(S.bp[s]) + 1) % ids.length];
    renderView();
  },
  friend: () => {
    S.friend = "on";
    pushLog("fl.hired");
    tone(SND.cash);
    renderView();
  },
  hire: (v) => {
    const x = STAFF.find((a) => a.id === v);
    if (S.staff || S.location === "garage" || S.balance < x.salary) return;
    S.staff = v;
    pushLog("staff.hired", { roleId: v, v: fmt(x.salary) });
    tone(SND.cash);
    renderView();
  },
  fire: () => {
    S.staff = null;
    pushLog("staff.dismissed");
    renderView();
  },
  labToggle: () => Viewer.toggle(),
  labReset: () => Viewer.reset(),
  labModel: (v) => {
    Viewer.pick = v;
    renderView();
  },
  labRetry: () => renderView(),
  shift: (v) => Shift.start(v),
  rest: () => {
    if (Shift.run) return;
    S.energy = Math.min(100, S.energy + CFG.restEnergy);
    pushLog("log.rest");
    advanceDay();
    renderView();
  },
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el && !el.disabled) ACTIONS[el.dataset.act](el.dataset.v, el);
});

addEventListener("keydown", (e) => {
  if (e.code === "Space" && !Shift.run && !/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) {
    e.preventDefault();
    setSpeed(S.speed ? 0 : S.lastSpeed || 1);
  }
});
let pan = null;
addEventListener("pointerdown", (e) => {
  const m = e.target.closest?.(".tmap");
  if (m && e.pointerType === "mouse" && !e.target.closest("button")) {
    pan = { m, x: e.clientX, y: e.clientY, l: m.scrollLeft, t: m.scrollTop };
    m.classList.add("drag");
  }
});
addEventListener("pointermove", (e) => {
  if (pan) {
    pan.m.scrollLeft = pan.l - (e.clientX - pan.x);
    pan.m.scrollTop = pan.t - (e.clientY - pan.y);
  }
});
for (const ev of ["pointerup", "pointercancel"])
  addEventListener(ev, () => {
    if (pan) {
      pan.m.classList.remove("drag");
      pan = null;
    }
  });

(function init() {
  let saved = null;
  try {
    saved = localStorage.getItem(LS_LANG);
  } catch (e) {}
  const known = saved in I18N;
  S.lang = known ? saved : "en";
  const resumed = loadGame();
  S.lang = known ? saved : "en";
  if (resumed) pushLog("log.resumed");
  else {
    pushLog("log.welcome");
    S.inbox.push({ key: "sms.welcome", at: stamp() });
  }
  Scene.init();
  applyLang(S.lang);
  go("garage");
  if (!known) $("#gate").hidden = false;
  $("#cloudBtn").style.opacity = 0.5;
  Cloud.init();
})();
