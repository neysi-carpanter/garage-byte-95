"use strict";
/* =====================================================================
   SAVE / LOAD (localStorage; S.bp is an alias of S.bps[S.cat] and is rebuilt on load)
   ===================================================================== */
function saveGame() {
  try {
    const { bp, ...rest } = S;
    rest.savedAt = Date.now();
    localStorage.setItem(LS_SAVE, JSON.stringify(rest));
    Cloud.push();
  } catch (e) {}
}

let saveTimer = 0;
const saveSoon = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveGame, 400);
};
function loadGame() {
  try {
    const raw = localStorage.getItem(LS_SAVE);
    if (!raw) return false;
    Object.assign(S, JSON.parse(raw));
    S.speed = 0;
    for (const c of CATEGORIES) S.bps[c.id] ??= bpDefault(c.id);
    if (!S.gens || !Object.keys(S.gens).length) S.gens = { mp3: S.gen || 0 };
    for (const c of CATEGORIES)
      for (const n of [2, 3])
        if (S.tech[c.id + n])
          PARTS.forEach((p) => {
            if (p.cat === c.id && tierOf(p) === n) S.tech[p.id] = true;
          });
    PARTS.forEach((p) => {
      if (
        tierOf(p) >= 2 &&
        (S.inv[p.id] > 0 || Object.values(S.bps).some((b) => Object.values(b).includes(p.id)))
      )
        S.tech[p.id] = true;
    });
    S.bp = S.bps[S.cat];
    return true;
  } catch (e) {
    return false;
  }
}
