"use strict";
/* =====================================================================
   RENDER
   ===================================================================== */
function renderNav() {
  $("#nav").innerHTML = NAV.map(
    (id) =>
      `<button data-act="nav" data-v="${id}" class="${id === S.section ? "on" : ""}">${t("nav." + id)}${id === "sales" && S.unread ? `<span class="dot">${S.unread}</span>` : ""}</button>`,
  ).join("");
}
let resetPan = false;
const renderView = () => {
  if (!Shift.run) {
    const mp = $(".tmap"),
      sl = mp && !resetPan ? mp.scrollLeft : 0,
      st = mp && !resetPan ? mp.scrollTop : 0;
    $("#view").innerHTML = VIEWS[S.section]();
    if (S.section === "factory") Shift.idle();
    const nm = $(".tmap");
    if (nm) {
      nm.scrollLeft = sl;
      nm.scrollTop = st;
    }
    resetPan = false;
  }
  if (S.section === "lab") Viewer.mount();
  updateHint();
  saveSoon();
};
function updateHint() {
  const el = $("#hint"),
    inv = Object.values(S.inv).reduce((a, b) => a + b, 0),
    has = Object.keys(S.models).length > 0;
  const done = [S.earned > 0 || inv > 0 || has, inv > 0 || has, has, S.totalSold > 0],
    cur = done.indexOf(false),
    dest = ["factory", "shop", "garage", "sales"];
  const html =
    S.totalSold >= 5 || S.hintOff
      ? ""
      : `<button class="x" data-act="hintClose" title="${t("ui.close")}">✕</button><b>${t("hint.title")}</b> ` +
        [1, 2, 3, 4]
          .map(
            (i) =>
              `<button class="step ${done[i - 1] ? "done" : i - 1 === cur ? "cur" : ""}" data-act="nav" data-v="${dest[i - 1]}">${i}. ${t("hint.s" + i)}</button>`,
          )
          .join(" → ") +
        (S.speed === 0 && S.days === 0
          ? ` <span class="muted">${t("hint.paused")}</span> <button class="primary" data-act="speed" data-v="1">${t("hint.start")}</button>`
          : "");
  if (html !== el.dataset.h) {
    el.dataset.h = html;
    el.innerHTML = html;
    el.hidden = !html;
  }
}
let pressed = false,
  dirty = false;
function scheduleRender() {
  if (S.section === "lab") return;
  if (pressed) dirty = true;
  else renderView();
}
addEventListener("pointerdown", () => {
  pressed = true;
});
for (const ev of ["pointerup", "pointercancel"])
  addEventListener(ev, () => {
    pressed = false;
    if (dirty) {
      dirty = false;
      setTimeout(renderView, 60);
    }
  });

function updateStatus() {
  renderEvt();
  $("#stDate").textContent = dateStr(stamp());
  const bal = $("#stBal");
  bal.textContent = fmt(S.balance);
  bal.className = "mono " + (S.balance < 0 ? "neg" : "pos");
  $("#stEn").textContent = Math.round(S.energy);
  $("#stRep").textContent = Math.round(S.rep);
  $("#stHype").textContent = Math.round(S.hype);
  $("#stLoc").textContent = t("loc." + S.location);
  $("#soundBtn").textContent = S.sound ? "🔊" : "🔇";
  $("#notifyBtn").textContent = S.notify ? "🔔" : "🔕";
  $("#notifyBtn").title = t("ui.notify");
  $("#musicBtn").style.opacity = S.music && S.sound ? 1 : 0.4;
  $("#musicBtn").title = t("ui.music");
  $("#newBtn").title = t("ui.new");
  document
    .querySelectorAll("#speedSeg button")
    .forEach((b) => b.classList.toggle("on", +b.dataset.v === S.speed));
  document
    .querySelectorAll("#langSeg button")
    .forEach((b) => b.classList.toggle("on", b.dataset.v === S.lang));
}
function go(section) {
  S.section = section;
  if (section === "sales") S.unread = 0;
  Scene.show(section === "garage" || section === "sales");
  renderNav();
  renderView();
}
function applyLang(lang) {
  S.lang = lang;
  try {
    localStorage.setItem(LS_LANG, lang);
  } catch (e) {}
  document.documentElement.lang = LANGS[lang].slice(0, 2);
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  renderNav();
  renderView();
  updateStatus();
}
