"use strict";
/* =====================================================================
   VIEWS
   ===================================================================== */
const NAV = ["garage", "shop", "factory", "sales", "market", "tech", "stats", "lab"];
const bar = (pct, cls = "") =>
  `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
const STAT_FMT = {
  q: (v) => "★".repeat(v),
  h: (v) => `${v} ${t("unit.h")}`,
  mb: (v) => (v >= 1024 ? `${v / 1024} GB` : `${v} MB`),
  g: (v) => `G${v}`,
  fps: (v) => `${v} fps`,
  mp: (v) => `${v} MP`,
};
const partBadges = (p) =>
  Object.entries(p.stats)
    .map(([k, v]) => `<span class="badge">${t("stat." + k)}: ${STAT_FMT[k](v)}</span>`)
    .join("");
const modelBadges = (m) =>
  `<span class="badge">${t("stat.q")}: ${m.q}</span><span class="badge">${t("stat.h")}: ${m.h} ${t("unit.h")}</span><span class="badge">${t("stat.mb")}: ${m.mb} MB</span>${m.screen ? `<span class="badge opt">${t("stat.lcd")}</span>` : ""}`;
const dateStr = ({ d, m, y }) =>
  `${d} ${new Intl.DateTimeFormat(LANGS[S.lang], { month: "short" }).format(new Date(y, m - 1, 1))} ${y}`;
const logVars = (v) => ({
  ...v,
  ...(v.locId && { loc: t("loc." + v.locId) }),
  ...(v.shiftId && { shift: t("f." + v.shiftId) }),
  ...(v.roleId && { role: t("staff." + v.roleId) }),
  ...(v.sig && { name: modelName(S.models[v.sig]) }),
  ...(v.catId && { cat: t("cat." + v.catId) }),
});

function locCards() {
  return `<div class="locs">${LOCATIONS.map((l) => {
    const here = l.id === S.location,
      ok = S.balance >= l.rent;
    const act = here
      ? `<span class="badge ok">${t("s.here")}</span>`
      : ok
        ? `<button class="primary" data-act="move" data-v="${l.id}">${t("s.move")}</button>`
        : `<button disabled>${t("s.need", { v: fmt(l.rent - S.balance) })}</button>`;
    return `<div class="loc ${here ? "state-now" : ""} ${ok || here ? "" : "dim"}"><div class="locpic"><svg viewBox="0 0 48 48" width="56" height="56">${LOC_ICON[l.id]}</svg></div>
      <div class="locinfo"><b>${t("loc." + l.id)}</b>
      <div class="mono">${t("s.rent")}: ${fmt(l.rent)}${t("s.mo")} · ${t("s.shelfn", { n: l.shelf })}</div>
      <div class="muted">${t("s.traffic")}</div>${bar(l.traffic, "c")}
      <div class="pos">+ ${t("loc." + l.id + ".pro")}</div><div class="neg">− ${t("loc." + l.id + ".con")}</div><div class="acts">${act}</div></div></div>`;
  }).join("")}</div>`;
}

const statLine = (p) =>
  Object.entries(p.stats)
    .map(([k, v]) => STAT_FMT[k](v))
    .join(" · ");
const AVATAR = (col) =>
  svg(
    `<circle cx="24" cy="16" r="9" fill="#e5c3a0"/><path d="M8 46c0-13 8-19 16-19s16 6 16 19z" fill="${col}"/>`,
    44,
  );

const NW = 212,
  NH = 78,
  GX = 64,
  GY = 14;
function mapHtml(nodes, edges) {
  const pos = Object.fromEntries(nodes.map((n) => [n.id, { x: n.d * (NW + GX), y: n.r * (NH + GY) }])),
    st = Object.fromEntries(nodes.map((n) => [n.id, n.st]));
  const W = Math.max(...nodes.map((n) => pos[n.id].x)) + NW,
    H = Math.max(...nodes.map((n) => pos[n.id].y)) + NH;
  const paths = edges
    .filter(([a, b]) => pos[a] && pos[b])
    .map(([a, b, dep]) => {
      const x1 = pos[a].x + NW,
        y1 = pos[a].y + NH / 2,
        x2 = pos[b].x,
        y2 = pos[b].y + NH / 2,
        mx = (x1 + x2) / 2;
      return `<path class="te ${dep ? "dep " : ""}${st[a] === "own" ? (st[b] === "own" ? "own" : "open") : ""}" d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}"/>`;
    })
    .join("");
  return `<div class="tmap"><div class="tcanvas" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}">${paths}</svg>${nodes
    .map((n) => `<div class="tn ${n.st}" style="left:${pos[n.id].x}px;top:${pos[n.id].y}px">${n.html}</div>`)
    .join("")}</div></div>`;
}
const resBtn = (id, cost) =>
  `<button class="primary" data-act="research" data-v="${id}" ${S.balance >= cost ? "" : "disabled"}>${fmt(cost)}</button>`;
function partNode(p, d, r) {
  const own = tierOf(p) < 2 || S.tech[p.id],
    open = !own && isOpenNode(p.id),
    cost = researchCost(p);
  const miss = own
    ? []
    : reqsOf(p)
        .filter((x) => !S.tech[x])
        .map((x) => partName(PART[x]));
  const sub =
    open || own
      ? statLine(p)
      : isUnlocked(CAT[p.cat])
        ? t("tr.need", { x: miss.join(", ") })
        : "🔒 " + t("cat." + p.cat);
  const act = own
    ? `<span class="ok">${tierOf(p) < 2 ? t("tr.base") : "✔ " + t("tt.done")}</span>`
    : open
      ? resBtn(p.id, cost)
      : `<span class="neg">${fmt(cost)}</span>`;
  return {
    id: p.id,
    d,
    r,
    st: own ? "own" : open ? "open" : "lock",
    html: `<div class="tt"><span class="ti">${ICON[p.slot](p, 28)}</span><b title="${partName(p)}">${partName(p)}</b></div><div class="ta"><small title="${sub}">${sub}</small>${act}</div>`,
  };
}
function treeCat(cat) {
  const parts = PARTS.filter((p) => p.cat === cat),
    up = parts.filter((p) => tierOf(p) >= 2),
    rows = slotsOf(cat).filter((sl) => up.some((p) => p.slot === sl)),
    memo = {},
    nodes = [],
    edges = [];
  rows.forEach((sl, r) => {
    const base = parts.find((p) => p.slot === sl && tierOf(p) < 2),
      mine = up.filter((p) => p.slot === sl);
    if (base) nodes.push(partNode(base, 0, r));
    mine.forEach((p) => {
      nodes.push(partNode(p, depthOf(p, memo), r));
      reqsOf(p).forEach((x) => edges.push([x, p.id, PART[x].slot !== p.slot]));
      if (base && !mine.some((q) => tierOf(q) < tierOf(p) && tierOf(q) >= 2)) edges.push([base.id, p.id]);
    });
  });
  return mapHtml(nodes, edges);
}
function treeAuto() {
  const A = S.auto,
    nodes = AUTO.map((a, i) => {
      const own = S.tech[a.id],
        open = !own && isOpenNode(a.id),
        miss = a.req && !S.tech[a.req] ? t("tr.need", { x: t("ab." + a.req) }) : t("ab." + a.id + ".s");
      return {
        id: a.id,
        d: i,
        r: 0,
        st: own ? "own" : open ? "open" : "lock",
        html: `<div class="tt"><span class="ti em">${a.icon}</span><b>${t("ab." + a.id)}</b></div><div class="ta"><small title="${miss}">${own ? (A.on[a.id] ? t("au.on") : t("au.off")) : miss}</small>${own ? `<span class="ok">✔</span>` : open ? resBtn(a.id, a.cost) : `<span class="neg">${fmt(a.cost)}</span>`}</div>`,
      };
    });
  const rows = AUTO.filter((a) => S.tech[a.id])
    .map((a) => {
      const on = A.on[a.id];
      return `<div class="arow"><span class="em">${a.icon}</span><div><b>${t("ab." + a.id)}</b><div class="muted">${t("ab." + a.id + ".d")}</div></div><button class="sw ${on ? "on" : ""}" data-act="autoToggle" data-v="${a.id}">${on ? t("au.on") : t("au.off")}</button></div>`;
    })
    .join("");
  const stp = (k, label, val, step) =>
    `<div class="row"><span>${label}</span><span class="stp"><button data-act="autoSet" data-v="${k}|${-step}">−</button><b class="mono">${val}</b><button data-act="autoSet" data-v="${k}|${step}">+</button></span></div>`;
  return (
    mapHtml(
      nodes,
      AUTO.filter((a) => a.req).map((a) => [a.req, a.id]),
    ) +
    `<div class="autos">${rows || `<div class="muted">${t("au.none")}</div>`}</div>` +
    (rows
      ? `<div class="autos">
    ${stp("reserve", t("au.reserve"), fmt(A.reserve), 50)}${stp("batch", t("au.batch"), A.batch, 1)}
    <div class="row"><span>${t("au.spent")}</span><b class="mono">${fmt(A.spent)}</b></div></div>`
      : "") +
    `<p class="muted" style="margin-top:10px">${t("au.note")}</p>`
  );
}
function techView() {
  const tab = S.tab === "auto" || CAT[S.tab] ? S.tab : "mp3";
  const tabs =
    CATEGORIES.map((c) => {
      const up = PARTS.filter((p) => p.cat === c.id && tierOf(p) >= 2),
        done = up.filter((p) => S.tech[p.id]).length,
        ok = isUnlocked(c);
      return `<button class="ttab ${tab === c.id ? "on" : ""} ${ok ? "" : "dim"}" data-act="tab" data-v="${c.id}">${ok ? "" : "🔒 "}${t("cat." + c.id)}<small>${done}/${up.length}</small></button>`;
    }).join("") +
    `<button class="ttab ${tab === "auto" ? "on" : ""}" data-act="tab" data-v="auto">⚙ ${t("tr.auto")}<small>${AUTO.filter((a) => S.tech[a.id]).length}/${AUTO.length}</small></button>`;
  const c = CAT[tab],
    lock =
      c && !isUnlocked(c)
        ? `<div class="muted" style="margin-bottom:8px">🔒 ${t("unlock.cat", { n: c.req.n, cat: t("cat." + c.req.cat) })} ${S.sold[c.req.cat]}/${c.req.n}</div>`
        : "";
  return `<section class="card"><h3>${t("tr.title")}</h3><div class="ttabs">${tabs}</div>${lock}${tab === "auto" ? treeAuto() : treeCat(tab)}<p class="muted" style="margin-top:8px">${t("tr.pan")}</p></section>`;
}

function assembly() {
  const sp = specs(S.bp),
    max = maxBuild(),
    days = buildDays(max),
    miss = slots()
      .filter((k) => S.bp[k] && !S.inv[S.bp[k]])
      .map((k) => slotName(k))
      .join(", ");
  const open = CATEGORIES.filter(isUnlocked);
  const tabs =
    open.length > 1
      ? `<div class="tabs">${open.map((c) => `<button class="${c.id === S.cat ? "on" : ""}" data-act="cat" data-v="${c.id}">${t("cat." + c.id)}</button>`).join("")}</div>`
      : "";
  const tiles = slots()
    .map((s) => {
      const id = S.bp[s],
        p = id && PART[id];
      return p
        ? `<button class="tile" data-act="bpNext" data-v="${s}" title="${partName(p)}">${ICON[s](p, 44)}<i class="q ${S.inv[id] ? "" : "zero"}">×${S.inv[id]}</i><small>${slotName(s)}</small></button>`
        : `<button class="tile empty" data-act="bpNext" data-v="${s}" title="${t("as.none")}"><span style="font-size:30px;line-height:44px">+</span><small>${slotName(s)}</small></button>`;
    })
    .join("");
  return `<h3>${t("as.title")}</h3>${tabs}<div class="bench"><div class="tiles">${tiles}</div>
    <div class="preview"><div class="pic" style="width:96px;height:120px">${deviceIcon(S.bp, 104, S.cat)}</div><div>
      <div class="mono">${t("as.cost")}: <b>${fmt(sp.cost)}</b> · ${t("as.fair")}: <b class="pos">${fmt(sp.fair)}</b></div><div class="mono pos">${t("as.profit", { v: fmt(sp.fair - sp.cost) })}</div>${miss ? `<div class="neg">${t("as.missing", { s: miss })}</div>` : ""}
      <div class="muted mono">${t("as.rate", { r: buildRate() })}</div>
      <div class="acts"><button class="primary" data-act="build" data-v="1" ${max < 1 ? "disabled" : ""}>${t("as.b1")}</button>
      <button data-act="build" data-v="max" ${max < 1 ? "disabled" : ""}>${t("as.bmax", { n: max })}${days ? " · " + t("as.days", { d: days }) : ""}</button></div></div></div></div>`;
}

function stock() {
  const parts = PARTS.filter((p) => S.inv[p.id] > 0),
    devs = Object.values(S.models).filter((m) => m.qty > 0);
  const val = parts.reduce((a, p) => a + p.price * S.inv[p.id], 0);
  const chip = (pic, n, tip) => `<span class="sitem" title="${tip}">${pic}<i>×${n}</i></span>`;
  return `<h3>${t("stock.title")}</h3><div class="stockrow">
    <div><div class="muted mono">${t("stock.parts", { v: fmt(val) })}</div><div class="sitems">${parts.length ? parts.map((p) => chip(ICON[p.slot](p, 34), S.inv[p.id], `${partName(p)} · ${fmt(p.price)}`)).join("") : `<span class="muted">—</span>`}</div></div>
    <div><div class="muted mono">${t("stock.devs", { n: devs.reduce((a, m) => a + m.qty, 0) })}</div><div class="sitems">${devs.length ? devs.map((m) => chip(deviceIcon(m.bp, 48, m.cat), m.qty, `${modelName(m)} · ${fmt(m.price)}`)).join("") : `<span class="muted">—</span>`}</div></div></div>`;
}

function crew() {
  const p = Math.round(CFG.friendCut * 100);
  const friend =
    S.friend === "on"
      ? `<div class="mate"><div class="pic">${AVATAR("#c46a6a")}</div><div class="info"><b>${t("crew.friend")}</b><div class="muted">${t("crew.friendOn", { r: CFG.friendBonus, p, v: fmt(S.friendPaid) })}</div></div></div>`
      : S.friend === "offered"
        ? `<div class="mate state-now"><div class="pic">${AVATAR("#c46a6a")}</div><div class="info"><b>${t("crew.friend")}</b><div class="muted">${t("crew.friendOffer", { p })}</div><div class="acts"><button class="primary" data-act="friend">${t("crew.accept")}</button></div></div></div>`
        : `<div class="mate off"><div class="pic">${AVATAR("#6a7388")}</div><div class="info"><b>${t("crew.friend")}</b><div class="muted">🔒 ${t("crew.friendLock", { n: 2, a: Math.min(2, S.builds) })}</div></div></div>`;
  const staff = STAFF.map((x) => {
    const on = S.staff === x.id,
      point = S.location !== "garage";
    const fxText = x.id === "seller" ? t("staff.sellerFx") : t("staff.assemblerFx", { r: x.rate });
    const act = on
      ? `<button data-act="fire">${t("staff.fire")}</button>`
      : S.staff
        ? ""
        : !point
          ? `<span class="muted">${t("staff.needPoint")}</span>`
          : S.balance >= x.salary
            ? `<button class="primary" data-act="hire" data-v="${x.id}">${t("staff.hire")}</button>`
            : `<button disabled>${t("s.need", { v: fmt(x.salary - S.balance) })}</button>`;
    return `<div class="mate ${on || (point && !S.staff) ? "" : "off"}"><div class="pic">${AVATAR(x.id === "seller" ? "#5be3a1" : "#ffb454")}</div>
      <div class="info"><b>${t("staff." + x.id)}</b> <span class="mono muted">${t("staff.pay", { v: fmt(x.salary) })}</span><div class="muted">${fxText}</div><div class="acts">${act}</div></div></div>`;
  }).join("");
  return `<h3>${t("crew.title")}</h3><div class="crew">${friend}${staff}</div>`;
}

function modelCards() {
  const list = Object.values(S.models).filter((m) => m.qty > 0);
  if (!list.length) return `<p class="muted">${t("mod.empty")}</p>`;
  return list
    .map(
      (m) => `<div class="model"><div class="pic">${deviceIcon(m.bp, 90, m.cat)}</div><div class="minfo">
    <b>${modelName(m)}</b>
    <div class="prow"><span class="muted">${t("mod.price")}</span><div class="qty">
      <button data-act="price" data-v="${m.sig}|-5">−5</button><button data-act="price" data-v="${m.sig}|-1">−1</button><b class="price">${fmt(m.price)}</b>
      <button data-act="price" data-v="${m.sig}|1">+1</button><button data-act="price" data-v="${m.sig}|5">+5</button></div>
      <span class="mono ${m.price <= m.fair ? "pos" : "neg"}">${t("mod.fair", { v: fmt(m.fair) })}</span></div>
    <div class="mono ledger"><span>${t("mod.cost")} <b>${fmt(m.cost)}</b></span><span>${t("mod.price")} <b>${fmt(m.price)}</b></span><span>${t("mod.friend")} <b class="neg">−${fmt(friendShare(m))}</b></span><span>${t("mod.net")} <b class="pos">+${fmt(netGain(m))}</b></span></div>
    <div class="demand"><span>${t("mod.demand")}</span>${bar(Math.min(100, buyProb(m) * 100), buyProb(m) > 0.5 ? "g" : buyProb(m) > 0.25 ? "" : "r")}<b class="mono">${Math.round(Math.min(100, buyProb(m) * 100))}%</b>
      <span>${t("mod.fresh")}</span><b class="mono ${fresh(m) < 0.7 ? "neg" : ""}">${Math.round(fresh(m) * 100)}%</b>
      <span>${t("mod.sat")}</span><b class="mono ${sat(m.cat) < 0.5 ? "neg" : ""}">${Math.round(sat(m.cat) * 100)}%</b></div>
    <div class="muted mono">${t("mod.qty")}: ${m.qty} · ${t("mod.shelf")}: ${m.listed} · ${t("mod.sold")}: ${m.sold}</div>
    <div class="acts"><button class="primary" data-act="sell" data-v="${m.sig}">${t("mod.sell")}</button><button data-act="hawk" data-v="${m.sig}">${t("mod.hawk")}</button>
      <button data-act="list" data-v="${m.sig}">${t("mod.list")}</button><button data-act="pull" data-v="${m.sig}">${t("mod.pull")}</button></div></div></div>`,
    )
    .join("");
}

const VIEWS = {
  garage: () => {
    const free = S.balance - monthlyCost();
    return `<div class="grid">
      <section class="card wide"><div class="kpis">
        <div class="kpi"><span>${t("fin.balance")}</span><b class="${S.balance < 0 ? "neg" : "pos"}">${fmt(S.balance)}</b></div>
        <div class="kpi"><span>${t("fin.reserve")}</span><b class="neg">−${fmt(monthlyCost())}</b></div>
        <div class="kpi"><span>${t("fin.free")}</span><b class="${free < 0 ? "neg" : "pos"}">${fmt(free)}</b></div></div></section>
      <section class="card wide">${assembly()}</section>
      <section class="card wide">${stock()}</section>
      <section class="card wide">${crew()}</section>
      <section class="card wide"><h3>${t("s.points")}</h3><div class="minis">${LOCATIONS.map(
        (
          l,
        ) => `<button class="mini ${l.id === S.location ? "state-now" : S.balance >= l.rent ? "" : "dim"}" data-act="nav" data-v="sales">
        <svg viewBox="0 0 48 48" width="34" height="34">${LOC_ICON[l.id]}</svg><span>${t("loc." + l.id)}<br><b class="mono">${fmt(l.rent)}${t("s.mo")}</b></span></button>`,
      ).join("")}</div></section>
      <section class="card wide"><h3>${t("g.log")}</h3><ul class="log">${S.log
        .slice(0, 6)
        .map((e) => `<li><time>${dateStr(e.at)}</time>${t(e.key, logVars(e.vars))}</li>`)
        .join("")}</ul></section></div>`;
  },

  shop: () => {
    const cat = CAT[S.shopCat];
    const tabs = CATEGORIES.map(
      (c) =>
        `<button data-act="shopCat" data-v="${c.id}" class="${c.id === cat.id ? "on" : ""} ${isUnlocked(c) ? "" : "locked"}">${isUnlocked(c) ? "" : "🔒 "}${t("cat." + c.id)}</button>`,
    ).join("");
    if (!isUnlocked(cat)) {
      const a = S.sold[cat.req.cat];
      return `<div class="tabs">${tabs}</div><section class="card"><h3>${t("cat." + cat.id)} <span class="badge lock">${t("locked")}</span></h3>
        <p>${t("unlock.cat", { n: cat.req.n, cat: t("cat." + cat.req.cat) })}</p>${bar((a / cat.req.n) * 100)}<p class="muted mono" style="margin-top:6px">${t("unlock.progress", { a, n: cat.req.n })}</p></section>`;
    }
    const total = cartTotal(),
      over = total > S.balance;
    const groups = slotsOf(cat.id)
      .map(
        (
          s,
        ) => `<section class="card"><h3>${slotName(s, cat.id)}${isOpt(s, cat.id) ? ` <span class="badge opt">${t("optional")}</span>` : ""}</h3>
      ${partsOf(s, cat.id)
        .map((p) => {
          const lock = !unlockedPart(p);
          return `<div class="part ${lock ? "dim" : ""}"><div class="pic">${ICON[s](p, 44)}</div>
        <div class="pinfo"><b>${partName(p)}</b><div class="muted mono">${statLine(p)} · ×${S.inv[p.id]}</div></div>
        <div class="pbuy"><span class="price">${fmt(p.price)}</span>${
          lock
            ? `<span class="badge lock">🔒 ${t("shop.locked", { n: tierOf(p) })}</span>`
            : `<div class="qty">
          ${[-1, 1, 5, 10].map((d) => `<button data-act="cart" data-v="${p.id}|${d}">${d > 0 ? "+" : "−"}${Math.abs(d)}</button>`).join("")}<b>${S.cart[p.id] || 0}</b></div>`
        }</div></div>`;
        })
        .join("")}</section>`,
      )
      .join("");
    return `<div class="tabs">${tabs}</div><p class="muted" style="margin-bottom:12px">${t("shop.hint")}</p><div class="slotgrid">${groups}</div>
      <div class="cartbar"><span class="mono">${t("shop.total")}: <b class="${over ? "neg" : "pos"}">${fmt(total)}</b> / ${fmt(S.balance)} ${over ? `· <span class="neg">${t("shop.short")}</span>` : ""}</span>
      <span><button data-act="cartClear" ${total ? "" : "disabled"}>${t("shop.clear")}</button> <button class="primary" data-act="buy" ${total && !over ? "" : "disabled"}>${t("shop.buy")}</button></span></div>`;
  },

  factory: () => `<canvas id="fCanvas" width="960" height="240"></canvas>
    <div class="row" style="margin-top:12px"><span>${t("st.energy")}</span><b class="mono">${Math.round(S.energy)} / 100</b></div>${bar(S.energy, S.energy < 30 ? "r" : "g")}
    <div class="shifts" style="margin-top:14px">${SHIFTS.map(
      (d) => `<div class="shift"><h4>${d.id === "day" ? "☀" : "☾"} ${t("f." + d.id)}</h4>
      <div class="mono muted">${t("f.line", { base: fmt(d.base), hit: fmt(d.perHit), e: d.energy })}</div>
      <div class="acts"><button class="primary" data-act="shift" data-v="${d.id}" ${S.energy >= d.energy ? "" : "disabled"}>${t("f.start")}</button>${S.energy >= d.energy ? "" : `<span class="neg">${t("f.tired")}</span>`}</div></div>`,
    ).join("")}
      <div class="shift"><h4>🛏 ${t("f.rest")}</h4><div class="mono muted">+${CFG.restEnergy + CFG.energyRegen} ${t("st.energy")}</div><div class="acts"><button data-act="rest">${t("f.rest")}</button></div></div></div>`,

  sales: () => `<div class="grid">
    <section class="card wide"><div class="row"><div><h3 style="margin:0">📣 ${t("ad.title")}</h3><div class="muted">${S.ad > 0 ? t("ad.on", { d: S.ad }) : t("ad.desc")}</div></div>
      <button class="primary" data-act="advert" ${S.balance >= adCost() && S.ad <= 0 ? "" : "disabled"}>${t("ad.btn", { v: fmt(adCost()) })}</button></div></section>
    <section class="card wide"><h3>${t("mod.title")} <span class="muted mono">· ${t("s.cap", { a: totalListed(), b: LOC(S.location).shelf })} · ${t("mod.total")}: ${S.totalSold}</span></h3>${modelCards()}</section>
    <section class="card wide"><h3>${t("s.points")}</h3>${locCards()}</section>
    <section class="card wide"><h3>${t("s.inbox")}</h3>${S.inbox.length ? `<ul class="sms">${S.inbox.map((m) => `<li><time>${dateStr(m.at)}</time>${t(m.key)}</li>`).join("")}</ul>` : `<p class="muted">${t("s.inboxEmpty")}</p>`}</section></div>`,

  market: () => {
    const you = youShare(),
      rest = 100 - you,
      tot = COMPETITORS.reduce((a, c) => a + c.power, 0);
    const rows = [
      ...COMPETITORS.map((c) => ({ name: c.name, share: Math.round((rest * c.power) / tot) })),
      { name: t("m.you"), share: you, you: true },
    ];
    const best = Math.max(0, ...Object.values(S.models).map(fresh)),
      left = Math.max(0, S.nextGen - S.days);
    return `<section class="card"><h3>${t("m.title")}</h3>
      <div class="row"><span>${t("m.next", { d: left })}</span><span class="mono">${t("m.gen", { n: S.gen + 1 })}</span></div>${bar((1 - left / MARKET.genDays) * 100, left < 20 ? "r" : "c")}
      <div style="margin-top:14px">${rows.map((c) => `<div class="row" style="flex-direction:column"><div style="display:flex;justify-content:space-between"><b>${c.name}</b><span class="mono">${c.share}%</span></div>${bar(c.share, c.you ? "g" : "")}</div>`).join("")}</div>
      <div class="row"><span>${t("m.last30")}</span><b class="mono">${sold30()}</b></div>
      <div class="row"><span>${t("m.fresh")}</span><b class="mono ${best && best < 0.7 ? "neg" : ""}">${Object.keys(S.models).length ? Math.round(best * 100) + "%" : "—"}</b></div></section>`;
  },

  tech: techView,
  stats: () => {
    const h = S.bal || [],
      tot = Object.values(S.sold).reduce((a, b) => a + b, 0),
      nodes = PARTS.filter((p) => tierOf(p) >= 2).length + AUTO.length,
      got = Object.keys(S.tech).filter((k) => S.tech[k] && (PART[k] || AUTO.some((a) => a.id === k))).length;
    const kpi = (l, v) => `<div class="kpi"><div class="muted">${l}</div><b class="mono">${v}</b></div>`;
    let chart = `<div class="muted">${t("sx.empty")}</div>`;
    if (h.length > 2) {
      const W = 640,
        H = 170,
        lo = Math.min(...h.map((x) => x.b), 0),
        hi = Math.max(...h.map((x) => x.b), 10),
        X = (i) => 8 + (i / (h.length - 1)) * (W - 16),
        Y = (v) => H - 18 - ((v - lo) / (hi - lo || 1)) * (H - 34);
      const pts = h.map((x, i) => `${X(i).toFixed(1)},${Y(x.b).toFixed(1)}`).join(" ");
      chart = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto"><defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb454" stop-opacity=".35"/><stop offset="1" stop-color="#ffb454" stop-opacity="0"/></linearGradient></defs>
        <line x1="8" x2="${W - 8}" y1="${Y(0)}" y2="${Y(0)}" stroke="#35415c" stroke-dasharray="4 4"/><polygon points="${X(0)},${H - 18} ${pts} ${X(h.length - 1)},${H - 18}" fill="url(#ar)"/>
        <polyline points="${pts}" fill="none" stroke="#ffb454" stroke-width="2.2" stroke-linejoin="round"/>
        <text x="8" y="12" fill="#7a88a3" font-size="11" font-family="monospace">${fmt(hi)}</text><text x="8" y="${H - 4}" fill="#7a88a3" font-size="11" font-family="monospace">${t("sx.day")} ${h[0].d}</text>
        <text x="${W - 8}" y="${H - 4}" fill="#7a88a3" font-size="11" text-anchor="end" font-family="monospace">${t("sx.day")} ${h.at(-1).d}</text></svg>`;
    }
    const mx = Math.max(1, ...Object.values(S.sold));
    const cats = CATEGORIES.map(
      (c) =>
        `<div class="row"><span style="min-width:96px">${t("cat." + c.id)}</span><div style="flex:1">${bar(((S.sold[c.id] || 0) / mx) * 100)}</div><b class="mono">${S.sold[c.id] || 0}</b></div>`,
    ).join("");
    const top =
      Object.values(S.models)
        .filter((m) => m.sold > 0)
        .sort((a, b) => b.sold * (b.price - b.cost) - a.sold * (a.price - a.cost))
        .slice(0, 5)
        .map(
          (m) =>
            `<div class="row"><span>${modelName(m)}</span><span class="mono">${m.sold} × +${fmt(Math.max(0, m.price - m.cost))}</span></div>`,
        )
        .join("") || `<div class="muted">${t("sx.empty")}</div>`;
    return `<div class="grid"><section class="card wide"><h3>${t("sx.title")}</h3><div class="kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">
      ${kpi(t("sx.days"), S.days)}${kpi(t("sx.bal"), fmt(S.balance))}${kpi(t("sx.sold"), tot)}${kpi(t("sx.models"), Object.keys(S.models).length)}${kpi(t("sx.res"), got + "/" + nodes)}</div></section>
      <section class="card wide"><h3>${t("sx.chart")}</h3>${chart}</section>
      <section class="card wide"><h3>${t("sx.ach")} <span class="muted">${ACH.filter((a) => S.ach && S.ach[a.id]).length}/${ACH.length}</span></h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">
        ${ACH.map((a) => {
          const ok = S.ach && S.ach[a.id],
            c = Math.min(a.max, Math.floor(a.cur()));
          return `<div class="arow" style="${ok ? "border-color:var(--amber)" : "opacity:.55"};padding:8px 10px"><span class="em">${ok ? a.icon : "🔒"}</span><div><b style="font-size:12px">${t("ach." + a.id)}</b>${ok ? "" : `<div class="muted" style="font-size:11px">${a.max >= 1000 ? fmt(c) + " / " + fmt(a.max) : c + " / " + a.max}</div>`}</div></div>`;
        }).join("")}</div></section>
      <section class="card"><h3>${t("sx.cats")}</h3>${cats}</section><section class="card"><h3>${t("sx.top")}</h3>${top}</section></div>`;
  },

  lab: () => {
    const cur = Viewer.curSig(),
      list = Object.values(S.models);
    const picker = list.length
      ? `<div class="tiles" style="margin-bottom:10px">
      <button class="tile ${cur === "" ? "state-now" : ""}" data-act="labModel" data-v="">${deviceIcon(S.bp, 44, S.cat)}<small>${t("l.bench")}</small></button>
      ${list.map((m) => `<button class="tile ${cur === m.sig ? "state-now" : ""}" data-act="labModel" data-v="${m.sig}" title="${modelName(m)}">${deviceIcon(m.bp, 44, m.cat)}<small>${m.cat === "mp3" ? m.mb + "MB·" + m.h + t("unit.h") : "Mk" + m.tier}</small></button>`).join("")}</div>`
      : `<p class="muted" style="margin-bottom:10px">${t("l.proto")}</p>`;
    return `<section class="card"><h3>${t("l.title")}</h3>${picker}<div id="labStage"></div>
      <div class="labctl"><label class="exp"><span>${t("l.explode")}</span><input type="range" id="exp" min="0" max="100" value="0"><b id="expv" class="mono">0%</b></label>
      <button class="primary" id="labToggle" data-act="labToggle"></button><button data-act="labReset">${t("l.reset")}</button></div><div id="labInfo"></div></section>`;
  },
};
