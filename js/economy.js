"use strict";
/* =====================================================================
   ECONOMY
   ===================================================================== */
const isUnlocked = (c) => !c.req || S.sold[c.req.cat] >= c.req.n;
const salaryOf = () => STAFF.find((x) => x.id === S.staff)?.salary ?? 0;
const monthlyCost = () =>
  Object.values(CFG.expenses).reduce((a, b) => a + b, 0) + LOC(S.location).rent + salaryOf();
const totalListed = () => Object.values(S.models).reduce((a, m) => a + m.listed, 0);
const totalQty = () => Object.values(S.models).reduce((a, m) => a + m.qty, 0);
const cartTotal = () => Object.entries(S.cart).reduce((a, [id, n]) => a + PART[id].price * n, 0);

function specs(bp, cat = S.cat) {
  const c = CAT[cat],
    ps = slotsOf(cat)
      .map((sl) => bp[sl])
      .filter(Boolean)
      .map((id) => PART[id]);
  const sum = (k) => ps.reduce((a, p) => a + (p.stats[k] || 0), 0);
  const st = { q: sum("q"), h: sum("h"), mb: sum("mb"), g: sum("g"), mp: sum("mp"), fps: sum("fps") };
  const cost = ps.reduce((a, p) => a + p.price, 0),
    screen = !!bp.screen;
  const value = c.base + Object.entries(c.w).reduce((a, [k, w]) => a + st[k] * w, 0) + (screen ? c.scr : 0);
  const tier = Math.max(1, Math.round(ps.reduce((a, p) => a + tierOf(p), 0) / ps.length));
  return {
    ...st,
    screen,
    cost,
    tier,
    fair: Math.max(Math.round(value), Math.ceil(cost * CFG.markup) + CFG.labor),
  };
}
const modelName = (m) =>
  m.cat === "mp3"
    ? t("dev.name", { mb: m.mb, h: m.h, lcd: m.screen ? t("dev.lcd") : "" })
    : `${t("one." + m.cat)} Mk${m.tier}${m.mp ? " · " + m.mp + " MP" : ""}`;
const applies = (d, m) => (!d.cats || d.cats.includes(m.cat)) && d.test(m);
const penalty = (m) =>
  Math.max(
    0.2,
    1 - SMS_DEFS.filter((d) => S.fired.includes(d.id) && applies(d, m)).reduce((a, d) => a + d.penalty, 0),
  );
const spec = (m) => m.q + m.h / 2 + m.mb / 16 + (m.screen ? 3 : 0);
const genOf = (cat) => S.gens[cat] || 0;
const standard = () => MARKET.base + genOf("mp3") * MARKET.step;
const fresh = (m) =>
  Math.max(
    0.25,
    Math.min(1.1, 0.5 + 0.5 * (m.cat === "mp3" ? spec(m) / standard() : m.tier / (1 + genOf(m.cat) * 0.4))),
  ) * Math.max(0.6, 1 - (S.days - m.born) / 360);
const buyProb = (m) =>
  Math.max(0, Math.min(1, (1.3 - m.price / m.fair) / 0.5)) *
  0.9 *
  penalty(m) *
  fresh(m) *
  sat(m.cat) *
  (0.6 + (S.hype / 100) * 0.8);
const sat = (cat) => Math.max(0.05, 1 - S.sales.reduce((a, x) => a + (x[1] === cat), 0) / CAT[cat].cap); // market room left: a category absorbs ~cap units per 30 days
const sold30 = () => S.hist.reduce((a, b) => a + b, 0) + S.daySold;
const youShare = () => Math.min(40, Math.round((sold30() / MARKET.size) * 100));

function buyParts(el) {
  const total = cartTotal();
  if (!total) return;
  if (total > S.balance) {
    tone(SND.err);
    fxEl(el, t("shop.short"), "loss");
    return;
  }
  S.balance -= total;
  for (const [id, n] of Object.entries(S.cart)) {
    S.inv[id] += n;
    const sl = PART[id].slot,
      bp = S.bps[PART[id].cat];
    if (!bp[sl] || !S.inv[bp[sl]]) bp[sl] = id;
  }
  S.cart = {};
  pushLog("log.bought", { v: fmt(total) });
  tone(SND.cash);
  fxEl(el, "−" + fmt(total), "loss");
}

const maxBuild = () =>
  Math.min(
    ...slots()
      .filter((s) => S.bp[s])
      .map((s) => S.inv[S.bp[s]]),
  );
const buildRate = () =>
  CFG.buildRate + (S.friend === "on" ? CFG.friendBonus : 0) + (S.staff === "assembler" ? STAFF[1].rate : 0);
const buildDays = (n) => Math.floor(n / buildRate());
function friendLine() {
  const inv = Object.values(S.inv).reduce((a, b) => a + b, 0);
  return (
    "fl." +
    (S.balance < 30
      ? "broke"
      : !totalQty() && !inv
        ? "start"
        : !totalQty()
          ? "parts"
          : !totalListed()
            ? "list"
            : "sold")
  );
}
function build(n, el, auto = false) {
  const max = maxBuild();
  n = n === "max" ? max : Math.min(+n, max);
  if (n < 1) return;
  const sp = specs(S.bp),
    sig = slots()
      .map((s) => S.bp[s] || "-")
      .join("."),
    days = buildDays(n);
  slots()
    .filter((s) => S.bp[s])
    .forEach((s) => {
      S.inv[S.bp[s]] -= n;
    });
  const m = (S.models[sig] ??= {
    sig,
    bp: { ...S.bp },
    cat: S.cat,
    ...sp,
    born: S.days,
    qty: 0,
    listed: 0,
    price: sp.fair,
    sold: 0,
  });
  m.qty += n;
  S.builds++;
  S.lastSig = sig;
  Viewer.pick = undefined;
  pushLog("log.built", { n, sig });
  if (S.friend === "on") {
    const saved = Math.floor(n / (buildRate() - CFG.friendBonus)) - days;
    if (saved > 0) pushLog("fl.helped", { d: saved });
  }
  if (!auto) {
    tone(SND.build);
    fxEl(el, "+" + n + " ✔", "info");
  }
  if (S.builds >= 2 && !S.friend) {
    S.friend = "offered";
    pushLog("fl.offer");
    toast("fl.offer", "toast.friend", "🧑‍🔧");
    ping();
  }
  if (!auto && S.speed) for (let i = 0; i < days; i++) advanceDay();
}

const friendShare = (m, price = m.price) =>
  S.friend === "on" ? Math.round(Math.max(0, price - m.cost) * CFG.friendCut) : 0;
const minPrice = (m) => m.cost + 1;
const netGain = (m) => m.price - m.cost - friendShare(m);
function sellUnit(m) {
  m.qty--;
  m.listed = Math.min(m.listed, m.qty);
  const cut = friendShare(m);
  S.balance += m.price - cut;
  S.friendPaid += cut;
  S.totalSold++;
  S.daySold++;
  S.sales.push([S.days, m.cat]);
  m.sold++;
  S.sold[m.cat]++;
  if (m.price <= m.fair * 1.05) {
    S.hype = Math.min(100, S.hype + 0.5);
    S.rep = Math.min(100, S.rep + 0.2);
  }
  Scene.sale();
  fxScene("+" + fmt(m.price - cut), "gain");
  tone(SND.cash);
  for (const c of CATEGORIES)
    if (!S.unl.includes(c.id) && isUnlocked(c)) {
      S.unl.push(c.id);
      pushLog("log.unlock", { catId: c.id });
      toast("log.unlock", "toast.unlock", "🔓", { cat: t("cat." + c.id) });
      ping();
    }
}

function dailySales() {
  const loc = LOC(S.location),
    listed = Object.values(S.models).filter((m) => m.listed > 0);
  if (!listed.length) return 0;
  const e =
    loc.traffic *
    0.12 *
    (S.ad > 0 ? 1.8 : 1) *
    (0.85 + S.rep / 200) *
    (0.7 + S.hype / 50) *
    (0.7 + Math.random() * 0.6) *
    (S.staff === "seller" && S.location !== "garage" ? STAFF[0].mult : 1);
  const n = Math.floor(e) + (Math.random() < e % 1 ? 1 : 0);
  let sold = 0;
  for (let i = 0; i < n; i++) {
    const pool = listed.filter((m) => m.listed > 0);
    if (!pool.length) break;
    const m = pool[(Math.random() * pool.length) | 0];
    if (Math.random() < buyProb(m)) {
      sellUnit(m);
      sold++;
    }
  }
  return sold;
}

function spotSell(m, tries, el, quiet = false) {
  let sold = 0;
  for (let i = 0; i < tries && m.qty > 0; i++)
    if (Math.random() < buyProb(m)) {
      sellUnit(m);
      sold++;
    }
  if (!sold && !quiet) {
    tone(SND.err);
    fxEl(el, t("fx.nodeal"), "loss");
  }
}

function checkSms() {
  if (S.days < 30) return;
  const def = SMS_DEFS.find(
    (d) =>
      !S.fired.includes(d.id) &&
      S.totalSold >= d.minSold &&
      Object.values(S.models).some((m) => m.sold > 0 && applies(d, m)),
  );
  if (!def) return;
  S.fired.push(def.id);
  S.inbox.unshift({ key: "sms." + def.id, at: stamp() });
  if (def.good) {
    S.hype = Math.min(100, S.hype + 10);
    S.rep = Math.min(100, S.rep + 3);
  }
  if (S.section !== "sales") {
    S.unread++;
    renderNav();
  }
  toast("sms." + def.id);
  ping();
}

function fitShelf() {
  let rem = LOC(S.location).shelf;
  for (const m of Object.values(S.models)) {
    m.listed = Math.min(m.listed, rem);
    rem -= m.listed;
  }
}

/* automation: runs once a day, opt-in, never spends below reserve + monthly costs, never piles up unsold stock */
const unsold = (cat) =>
  Object.values(S.models)
    .filter((m) => m.cat === cat)
    .reduce((a, m) => a + m.qty, 0);
function autoRun() {
  const A = S.auto,
    on = (id) => S.tech[id] && A.on[id];
  if (!AUTO.some((a) => on(a.id))) return;
  const old = S.cat,
    floor = A.reserve + monthlyCost();
  for (const c of CATEGORIES) {
    if (!S.unl.includes(c.id)) continue;
    setCat(c.id);
    const full = unsold(c.id) >= A.batch * 2,
      used = slots().filter((s) => S.bp[s]);
    if (on("autoBuy") && !full && used.every((s) => unlockedPart(PART[S.bp[s]]))) {
      const need = used.map((s) => [S.bp[s], Math.max(0, A.batch - S.inv[S.bp[s]])]).filter((x) => x[1] > 0);
      const cost = need.reduce((a, [id, q]) => a + PART[id].price * q, 0);
      if (cost > 0 && S.balance - cost >= floor) {
        need.forEach(([id, q]) => {
          S.inv[id] += q;
        });
        S.balance -= cost;
        A.spent += cost;
        pushLog("log.autobuy", { v: fmt(cost), catId: c.id });
      }
    }
    if (on("autoBuild") && !full) {
      const n = Math.min(maxBuild(), A.batch, Math.max(1, Math.floor(buildRate())));
      if (n >= 1) build(n, null, true);
    }
  }
  setCat(old);
  if (on("autoList")) {
    let free = LOC(S.location).shelf - totalListed();
    for (const m of Object.values(S.models)) {
      const add = Math.min(m.qty - m.listed, free);
      if (add > 0) {
        m.listed += add;
        free -= add;
      }
    }
  }
  if (on("autoHawk")) for (const m of Object.values(S.models)) if (m.qty > 0) spotSell(m, 2, null, true);
}

/* achievements: pure bragging rights, no effect on the economy */
const nRes = () => Object.keys(S.tech).filter((k) => S.tech[k] && PART[k]).length;
const ACH = [
  { id: "s1", icon: "🛒", cur: () => S.totalSold, max: 1 },
  { id: "s10", icon: "📦", cur: () => S.totalSold, max: 10 },
  { id: "s100", icon: "💯", cur: () => S.totalSold, max: 100 },
  { id: "s500", icon: "🏆", cur: () => S.totalSold, max: 500 },
  { id: "b1k", icon: "💵", cur: () => S.balance, max: 1000 },
  { id: "b10k", icon: "💰", cur: () => S.balance, max: 10000 },
  { id: "b50k", icon: "🏦", cur: () => S.balance, max: 50000 },
  { id: "r1", icon: "🔬", cur: nRes, max: 1 },
  { id: "r10", icon: "🧪", cur: nRes, max: 10 },
  { id: "r30", icon: "🎓", cur: nRes, max: 30 },
  { id: "c3", icon: "🏪", cur: () => S.unl.length, max: 3 },
  { id: "c6", icon: "🌐", cur: () => S.unl.length, max: CATEGORIES.length },
  { id: "au", icon: "🤖", cur: () => AUTO.filter((a) => S.tech[a.id]).length, max: AUTO.length },
];
function checkAch() {
  S.ach ??= {};
  for (const a of ACH)
    if (!S.ach[a.id] && a.cur() >= a.max) {
      S.ach[a.id] = S.days || 1;
      const name = t("ach." + a.id);
      pushLog("log.ach", { name });
      toast("ach.new", "toast.ach", "🏆", { name });
      ping();
    }
}
/* random events: always a visible choice, never a silent loss; ignoring one just lets it expire */
const topModel = () =>
  Object.values(S.models)
    .filter((m) => m.qty >= 3)
    .sort((a, b) => b.qty - a.qty)[0];
const EVENTS = {
  tax: {
    ok: () => S.totalSold >= 20 && S.balance > 200,
    mk: () => ({ x: Math.max(30, Math.round(S.balance * 0.05)) }),
    can: (v, i) => i === 1 || S.balance >= v.x,
  },
  fair: {
    ok: () => S.totalSold >= 10 && S.balance > 150,
    mk: () => ({ x: Math.max(80, Math.round(S.balance * 0.06)) }),
    can: (v, i) => i === 1 || S.balance >= v.x,
  },
  bulk: {
    ok: () => !!topModel(),
    mk: () => {
      const m = topModel(),
        n = Math.min(m.qty, 6),
        p = Math.round(m.price * 1.3);
      return { sig: m.sig, n, p, tot: n * p, name: modelName(m) };
    },
    can: (v, i) => i === 1 || (S.models[v.sig] && S.models[v.sig].qty >= v.n),
  },
  find: { ok: () => true, instant: true },
};
function evtTick() {
  S.nextEvt ??= S.days + 30;
  if (S.evt && S.days > S.evt.until) {
    pushLog("evt.gone");
    S.evt = null;
  }
  if (S.evt || S.days < S.nextEvt || S.totalSold < 10) return;
  S.nextEvt = S.days + 25 + Math.floor(Math.random() * 20);
  const pool = Object.keys(EVENTS).filter((k) => EVENTS[k].ok()),
    id = pool[Math.floor(Math.random() * pool.length)];
  if (!id) return;
  if (EVENTS[id].instant) {
    const sl = slots().filter((x) => !isOpt(x)),
      got = [];
    for (let k = 0; k < 2; k++) {
      const p = partsOf(sl[Math.floor(Math.random() * sl.length)]).find((x) => tierOf(x) < 2);
      if (p) {
        S.inv[p.id] = (S.inv[p.id] || 0) + 1;
        got.push(partName(p));
      }
    }
    pushLog("evt.r.find", { x: got.join(", ") });
    toast("evt.r.find", "toast.evt", "🎁", { x: got.join(", ") });
    ping();
    return;
  }
  S.evt = { id, v: EVENTS[id].mk(), until: S.days + 12 };
  toast("evt." + id + ".t", "toast.evt", "📬");
  ping();
}
function evtResolve(i) {
  const e = S.evt;
  if (!e) return;
  const d = EVENTS[e.id],
    v = e.v;
  if (!d.can(v, i)) return;
  const done = (key, vars = {}) => {
    pushLog(key, vars);
    toast(key, "toast.evt", "📬", vars);
    S.evt = null;
  };
  if (e.id === "tax") {
    if (i === 0) {
      S.balance -= v.x;
      S.rep += 2;
      done("evt.r.pay", { x: fmt(v.x) });
    } else if (Math.random() < 0.5) done("evt.r.win");
    else {
      const f = Math.min(S.balance, v.x * 2);
      S.balance -= f;
      done("evt.r.lose", { x: fmt(f) });
    }
  } else if (e.id === "fair") {
    if (i === 0) {
      S.balance -= v.x;
      S.hype = Math.min(100, S.hype + 25);
      S.ad = Math.max(S.ad, 10);
      done("evt.r.fair", { x: fmt(v.x) });
    } else {
      S.evt = null;
    }
  } else if (e.id === "bulk") {
    if (i === 0) {
      const m = S.models[v.sig],
        share = friendShare(m, v.p) * v.n;
      m.qty -= v.n;
      m.listed = Math.min(m.listed, m.qty);
      m.sold += v.n;
      S.sold[m.cat] = (S.sold[m.cat] || 0) + v.n;
      S.totalSold += v.n;
      S.daySold += v.n;
      S.balance += v.tot - share;
      S.earned += v.tot - share;
      done("evt.r.bulk", { n: v.n, x: fmt(v.tot) });
    } else {
      S.evt = null;
    }
  }
  tone(SND.cash);
  updateStatus();
  renderView();
}
function renderEvt() {
  const el = $("#evt"),
    e = S.evt;
  if (!el) return;
  if (!e) {
    if (!el.hidden) {
      el.hidden = true;
      el.dataset.h = "";
    }
    return;
  }
  const d = EVENTS[e.id],
    v = { ...e.v, y: fmt((e.v.x || 0) * 2), x: fmt(e.v.x || 0), p: fmt(e.v.p || 0), tot: fmt(e.v.tot || 0) };
  const html = `<b>📬 ${t("evt." + e.id + ".t")}</b> <span class="muted">${t("evt." + e.id + ".d", v)}</span><div class="row">${[0, 1].map((i) => `<button class="${i ? "" : "primary"}" data-act="evt" data-v="${i}" ${d.can(e.v, i) ? "" : "disabled"}>${t("evt." + e.id + ".o" + i, v)}</button>`).join("")}<span class="muted">${t("evt.left", { d: Math.max(0, e.until - S.days) })}</span></div>`;
  if (html !== el.dataset.h) {
    el.dataset.h = html;
    el.innerHTML = html;
    el.hidden = false;
  }
}
/* time */
function advanceDay() {
  S.days++;
  (S.bal ??= []).push({ d: S.days, b: Math.round(S.balance) });
  if (S.bal.length > 240) S.bal.shift();
  if (++S.day > CFG.daysInMonth) {
    S.day = 1;
    if (++S.month > 12) {
      S.month = 1;
      S.year++;
    }
    const c = monthlyCost();
    if (S.grace > 0) {
      S.grace--;
      pushLog("log.grace");
    } else {
      const pd = Math.min(Math.max(S.balance, 0), c);
      S.balance -= pd;
      if (pd < c && S.staff) {
        S.staff = null;
        pushLog("staff.quit");
      }
      pushLog(pd < c ? "log.short" : "log.month", pd < c ? { a: fmt(pd), v: fmt(c) } : { v: fmt(c) });
    }
  }
  S.energy = Math.min(100, S.energy + CFG.energyRegen);
  S.hype = Math.max(0, S.hype - 0.15);
  if (S.ad > 0) S.ad--;
  S.sales = S.sales.filter((x) => x[0] > S.days - 30);
  S.hist.push(S.daySold);
  S.daySold = 0;
  if (S.hist.length > 30) S.hist.shift();
  if (S.days >= S.nextGen) {
    // rivals develop every category in turn
    const pool = S.unl,
      cat = pool[S.gen % pool.length],
      name = COMPETITORS[S.gen % COMPETITORS.length].name;
    S.gen++;
    S.gens[cat] = genOf(cat) + 1;
    S.nextGen += Math.max(20, Math.round(MARKET.genDays / pool.length));
    S.hype = Math.max(0, S.hype - 3);
    const dev = t("new." + cat);
    pushLog("ev.gen", { name, dev });
    toast("ev.gen", "toast.market", "🏭", { name, dev });
    ping();
  }
  autoRun();
  const sold = dailySales();
  checkSms();
  checkAch();
  evtTick();
  updateStatus();
  if (sold || S.day === 1 || S.section === "factory") scheduleRender();
}
let timer = null;
function setSpeed(v) {
  S.speed = v;
  if (v) S.lastSpeed = v;
  clearInterval(timer);
  if (v) timer = setInterval(advanceDay, CFG.tickMs / v);
  updateStatus();
}
