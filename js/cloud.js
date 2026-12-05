"use strict";
/* =====================================================================
   CLOUD SAVE (artifact db + user: private per-account doc) + SAVE CODE (works everywhere)
   ===================================================================== */
const Cloud = {
  db: null,
  doc: null,
  state: "off",
  t: 0,
  last: 0,
  L: {
    ru: {
      title: "Сохранения",
      acc: "Аккаунт Claude",
      on: "Вход выполнен — прогресс сохраняется в облако автоматически.",
      off: "Вход недоступен в этом окне — используйте код сохранения.",
      up: "Сохранить в облако",
      down: "Загрузить из облака",
      ok: "Готово.",
      none: "В облаке пусто.",
      err: "Ошибка облака.",
      code: "Код сохранения (перенос на другое устройство)",
      copy: "Копировать",
      imp: "Загрузить из кода",
      bad: "Неверный код.",
      close: "Закрыть",
      ask: "Заменить текущий прогресс?",
      newer: "Найдено более новое облачное сохранение — загружаю…",
    },
    ua: {
      title: "Збереження",
      acc: "Акаунт Claude",
      on: "Вхід виконано — прогрес зберігається в хмару автоматично.",
      off: "Вхід недоступний у цьому вікні — використайте код збереження.",
      up: "Зберегти в хмару",
      down: "Завантажити з хмари",
      ok: "Готово.",
      none: "У хмарі порожньо.",
      err: "Помилка хмари.",
      code: "Код збереження (перенесення на інший пристрій)",
      copy: "Копіювати",
      imp: "Завантажити з коду",
      bad: "Невірний код.",
      close: "Закрити",
      ask: "Замінити поточний прогрес?",
      newer: "Знайдено новіше хмарне збереження — завантажую…",
    },
    en: {
      title: "Saves",
      acc: "Claude account",
      on: "Signed in — progress syncs to the cloud automatically.",
      off: "Sign-in is unavailable in this window — use the save code.",
      up: "Save to cloud",
      down: "Load from cloud",
      ok: "Done.",
      none: "Nothing in the cloud yet.",
      err: "Cloud error.",
      code: "Save code (move to another device)",
      copy: "Copy",
      imp: "Load from code",
      bad: "Invalid code.",
      close: "Close",
      ask: "Replace current progress?",
      newer: "Newer cloud save found — loading…",
    },
  },
  tr(k) {
    return (this.L[S.lang] || this.L.en)[k];
  },
  async init() {
    try {
      if (!window.claude?.use) return;
      const user = await claude.use("user"),
        db = await claude.use("db");
      if (!user || !db) return;
      const id = await user.id();
      this.db = db;
      this.doc = db.collection("data/users/" + id).doc("garage95");
      this.state = "on";
      $("#cloudBtn").style.opacity = 1;
      const snap = await this.doc.get();
      if (snap.exists) {
        const d = snap.data();
        let loc = 0;
        try {
          loc = JSON.parse(localStorage.getItem(LS_SAVE) || "{}").savedAt || 0;
        } catch (e) {}
        if (d.json && d.savedAt > loc + 1000) {
          try {
            localStorage.setItem(LS_SAVE, d.json);
            toast0(this.tr("newer"));
            setTimeout(() => location.reload(), 900);
          } catch (e) {}
        }
      }
    } catch (e) {
      this.state = "off";
    }
  },
  push(force) {
    if (this.state !== "on") return;
    clearTimeout(this.t);
    this.t = setTimeout(
      async () => {
        try {
          const json = localStorage.getItem(LS_SAVE);
          if (json) {
            await this.doc.set({ json, savedAt: JSON.parse(json).savedAt || Date.now() });
            this.last = Date.now();
          }
        } catch (e) {}
      },
      force ? 0 : 8000,
    );
  },
  enc() {
    return btoa(unescape(encodeURIComponent(localStorage.getItem(LS_SAVE) || "")));
  },
  dec(c) {
    const j = decodeURIComponent(escape(atob(c.trim())));
    const o = JSON.parse(j);
    if (!o || typeof o !== "object" || !o.bps) throw 0;
    return j;
  },
  open() {
    const el = document.createElement("div");
    el.style.cssText =
      "position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:16px";
    saveGame();
    const on = this.state === "on";
    el.innerHTML = `<div style="background:#12161f;border:1px solid #ffb454;border-radius:10px;max-width:460px;width:100%;padding:16px;font:13px ui-monospace,monospace;color:#d7dde9">
      <b style="color:#ffb454;font-size:15px">☁ ${this.tr("title")}</b>
      <p style="margin:10px 0 6px"><b>${this.tr("acc")}:</b> ${on ? "✅ " + this.tr("on") : "⚠ " + this.tr("off")}</p>
      ${on ? `<div style="display:flex;gap:8px;margin-bottom:12px"><button data-c="up">${this.tr("up")}</button><button data-c="down">${this.tr("down")}</button></div>` : ""}
      <div style="margin:10px 0 4px">${this.tr("code")}</div>
      <textarea readonly style="width:100%;height:70px;background:#0b0e14;color:#9fe;border:1px solid #2a3350;font:11px monospace">${this.enc()}</textarea>
      <div style="display:flex;gap:8px;margin:6px 0"><button data-c="copy">${this.tr("copy")}</button><button data-c="imp">${this.tr("imp")}</button><span style="flex:1"></span><button data-c="x">${this.tr("close")}</button></div>
      <div data-c="msg" style="min-height:16px;color:#5be3a1"></div></div>`;
    const msg = (x) => (el.querySelector("[data-c=msg]").textContent = x),
      ta = el.querySelector("textarea");
    el.addEventListener("click", async (e) => {
      const c = e.target.dataset?.c;
      if (e.target === el || c === "x") return el.remove();
      if (!c) return;
      try {
        if (c === "copy") {
          ta.select();
          try {
            await navigator.clipboard.writeText(ta.value);
          } catch (_) {
            document.execCommand("copy");
          }
          msg(this.tr("ok"));
        } else if (c === "up") {
          this.push(true);
          msg(this.tr("ok"));
        } else if (c === "down") {
          const sn = await this.doc.get();
          if (!sn.exists) return msg(this.tr("none"));
          if (confirm(this.tr("ask"))) {
            localStorage.setItem(LS_SAVE, sn.data().json);
            location.reload();
          }
        } else if (c === "imp") {
          ta.readOnly = false;
          if (ta.dataset.arm !== "1") {
            ta.dataset.arm = "1";
            ta.value = "";
            ta.focus();
            msg("↑ " + this.tr("code"));
            return;
          }
          let j;
          try {
            j = this.dec(ta.value);
          } catch (_) {
            return msg(this.tr("bad"));
          }
          if (confirm(this.tr("ask"))) {
            localStorage.setItem(LS_SAVE, j);
            location.reload();
          }
        }
      } catch (_) {
        msg(this.tr("err"));
      }
    });
    document.body.appendChild(el);
  },
};
function toast0(x) {
  const d = document.createElement("div");
  d.textContent = x;
  d.style.cssText =
    "position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#12161f;border:1px solid #ffb454;color:#ffb454;padding:8px 14px;border-radius:8px;z-index:100;font:13px monospace";
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2500);
}
