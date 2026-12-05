"use strict";
/* =====================================================================
   STATE
   ===================================================================== */
const S = {
  lang: "en",
  section: "garage",
  shopCat: "mp3",
  speed: 0,
  sound: true,
  day: 1,
  month: 1,
  year: CFG.startYear,
  days: 0,
  balance: CFG.startBalance,
  grace: CFG.graceMonths,
  energy: 100,
  rep: 0,
  hype: 0,
  ad: 0,
  location: "garage",
  sold: Object.fromEntries(CATEGORIES.map((c) => [c.id, 0])),
  totalSold: 0,
  inv: Object.fromEntries(PARTS.map((p) => [p.id, 0])),
  cart: {},
  models: {},
  earned: 0,
  lastShift: null,
  builds: 0,
  friend: null,
  staff: null,
  friendPaid: 0,
  inbox: [],
  unread: 0,
  fired: [],
  log: [],
  gen: 0,
  gens: {},
  nextGen: MARKET.genDays,
  daySold: 0,
  hist: [],
  cat: "mp3",
  tech: {},
  unl: ["mp3"],
  sales: [],
  tab: "mp3",
  bal: [],
  music: false,
  notify: true,
  hintOff: false,
  auto: { on: {}, reserve: 100, batch: 5, spent: 0 },
};
S.bps = Object.fromEntries(CATEGORIES.map((c) => [c.id, bpDefault(c.id)]));
S.bp = S.bps.mp3;
const stamp = () => ({ d: S.day, m: S.month, y: S.year });
const pushLog = (key, vars = {}) => {
  S.log.unshift({ key, vars, at: stamp() });
  if (S.log.length > 120) S.log.length = 120;
};
