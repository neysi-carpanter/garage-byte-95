"use strict";
/* =====================================================================
   CONFIG & CATALOG (pure data)
   ===================================================================== */
const CFG = {
  startYear: 1995,
  daysInMonth: 30,
  tickMs: 6000,
  graceMonths: 1,
  startBalance: 300,
  markup: 1.9,
  labor: 4,
  energyRegen: 8,
  restEnergy: 40,
  buildRate: 6,
  friendCut: 0.05,
  friendBonus: 6,
  expenses: { light: 40, supplies: 25 },
};

const CATEGORIES = [
  // slots, optional slots, fair-price formula (base + Σ w·stat), research costs for Mk2/Mk3
  {
    id: "mp3",
    cap: 140,
    slots: ["case", "board", "chip", "memory", "buttons", "jack", "battery", "screen"],
    opt: ["screen"],
    base: 18,
    w: { q: 2.5, h: 2.2, mb: 1 / 6 },
    scr: 14,
  },
  {
    id: "phone",
    cap: 45,
    req: { cat: "mp3", n: 10 },
    slots: ["case", "board", "chip", "memory", "battery", "screen", "camera", "antenna"],
    opt: ["camera"],
    base: 70,
    w: { q: 3, h: 0.25, mb: 0.2, g: 12, mp: 30, fps: 1.2 },
    scr: 0,
  },
  {
    id: "camera",
    cap: 30,
    req: { cat: "phone", n: 10 },
    slots: ["case", "board", "chip", "memory", "battery", "lens", "sensor", "screen"],
    opt: ["screen"],
    base: 100,
    w: { q: 4, h: 2, mb: 0.1, g: 10, mp: 45 },
    scr: 8,
  },
  {
    id: "tablet",
    cap: 20,
    req: { cat: "camera", n: 10 },
    slots: ["case", "board", "chip", "memory", "battery", "screen", "camera"],
    opt: ["camera"],
    base: 160,
    w: { q: 4, h: 6, mb: 0.05, g: 15, mp: 6, fps: 1 },
    scr: 0,
  },
  {
    id: "laptop",
    cap: 14,
    req: { cat: "tablet", n: 10 },
    slots: ["case", "board", "chip", "memory", "battery", "screen", "keyboard"],
    opt: [],
    base: 320,
    w: { q: 5, h: 10, mb: 0.03, g: 30, fps: 0.8 },
    scr: 0,
  },
  {
    id: "pc",
    cap: 10,
    req: { cat: "laptop", n: 10 },
    slots: ["case", "board", "chip", "memory", "gpu", "psu"],
    opt: [],
    base: 500,
    w: { q: 5, mb: 0.03, g: 40, fps: 1.5 },
    scr: 0,
  },
  {
    id: "watch",
    cap: 10,
    req: { cat: "pc", n: 10 },
    slots: ["case", "board", "chip", "memory", "battery", "screen", "sensor"],
    opt: ["sensor"],
    base: 300,
    w: { q: 4, h: 0.8, mb: 0.05, g: 25, fps: 1.5 },
    scr: 0,
  },
  {
    id: "console",
    cap: 8,
    req: { cat: "watch", n: 10 },
    slots: ["case", "board", "chip", "memory", "gpu", "psu"],
    opt: [],
    base: 650,
    w: { q: 5, mb: 0.02, g: 45, fps: 2 },
    scr: 0,
  },
  {
    id: "drone",
    cap: 6,
    req: { cat: "console", n: 10 },
    slots: ["case", "board", "chip", "battery", "motor", "camera", "antenna"],
    opt: ["camera"],
    base: 900,
    w: { q: 5, h: 250, g: 30, mp: 35 },
    scr: 0,
  },
  {
    id: "vr",
    cap: 5,
    req: { cat: "drone", n: 10 },
    slots: ["case", "board", "chip", "gpu", "battery", "screen", "lens"],
    opt: [],
    base: 1200,
    w: { q: 5, h: 15, g: 30, fps: 2 },
    scr: 0,
  },
];

const PARTS = [
  // stats: q quality, h battery hours, mb memory
  { id: "case_plastic", cat: "mp3", slot: "case", price: 3, stats: { q: 1 } },
  { id: "case_metal", cat: "mp3", slot: "case", price: 8, stats: { q: 3 } },
  { id: "board_basic", cat: "mp3", slot: "board", price: 6, stats: { q: 1 } },
  { id: "board_pro", cat: "mp3", slot: "board", price: 14, stats: { q: 3 } },
  { id: "chip_8bit", cat: "mp3", slot: "chip", price: 5, stats: { q: 1 } },
  { id: "chip_dac16", cat: "mp3", slot: "chip", price: 12, stats: { q: 3 } },
  { id: "mem_16", cat: "mp3", slot: "memory", price: 7, stats: { mb: 16 } },
  { id: "mem_64", cat: "mp3", slot: "memory", price: 18, stats: { mb: 64 } },
  { id: "btn_rubber", cat: "mp3", slot: "buttons", price: 2, stats: { q: 1 } },
  { id: "jack_35", cat: "mp3", slot: "jack", price: 1, stats: { q: 1 } },
  { id: "bat_3h", cat: "mp3", slot: "battery", price: 3, stats: { h: 3 } },
  { id: "bat_6h", cat: "mp3", slot: "battery", price: 6, stats: { h: 6 } },
  { id: "bat_10h", cat: "mp3", slot: "battery", price: 11, stats: { h: 10 } },
  { id: "lcd_mini", cat: "mp3", slot: "screen", price: 9, stats: { q: 2 }, optional: true },
];
// rows: [price, stats, tier?]; tier defaults to the row number. Mk2/Mk3 parts need research.
const TABLE = {
  phone: {
    case: [
      [10, { q: 1 }],
      [18, { q: 2 }],
      [34, { q: 3 }],
    ],
    board: [
      [18, { q: 1 }],
      [30, { q: 2 }],
      [52, { q: 3 }],
    ],
    chip: [
      [25, { g: 1 }],
      [48, { g: 2 }],
      [90, { g: 3 }],
    ],
    memory: [
      [12, { mb: 8 }],
      [28, { mb: 32 }],
      [60, { mb: 128 }],
    ],
    battery: [
      [10, { h: 48 }],
      [18, { h: 96 }],
      [30, { h: 160 }],
    ],
    screen: [
      [22, { fps: 10, q: 1 }],
      [40, { fps: 20, q: 2 }],
      [75, { fps: 30, q: 3 }],
    ],
    camera: [
      [30, { mp: 0.3 }, 2],
      [60, { mp: 1 }, 3],
    ],
    antenna: [
      [8, { q: 1 }],
      [16, { q: 2 }],
      [30, { q: 3 }],
    ],
  },
  camera: {
    case: [
      [14, { q: 1 }],
      [26, { q: 2 }],
      [48, { q: 3 }],
    ],
    board: [
      [22, { q: 1 }],
      [38, { q: 2 }],
      [66, { q: 3 }],
    ],
    chip: [
      [30, { g: 1 }],
      [55, { g: 2 }],
      [100, { g: 3 }],
    ],
    memory: [
      [15, { mb: 16 }],
      [35, { mb: 64 }],
      [80, { mb: 256 }],
    ],
    battery: [
      [12, { h: 6 }],
      [22, { h: 12 }],
      [38, { h: 24 }],
    ],
    lens: [
      [28, { q: 1 }],
      [60, { q: 2 }],
      [120, { q: 3 }],
    ],
    sensor: [
      [35, { mp: 0.3 }],
      [80, { mp: 1 }],
      [160, { mp: 3 }],
    ],
    screen: [
      [20, { q: 1 }],
      [40, { q: 2 }],
      [70, { q: 3 }],
    ],
  },
  tablet: {
    case: [
      [30, { q: 1 }],
      [52, { q: 2 }],
      [95, { q: 3 }],
    ],
    board: [
      [45, { q: 1 }],
      [80, { q: 2 }],
      [140, { q: 3 }],
    ],
    chip: [
      [60, { g: 1 }],
      [110, { g: 2 }],
      [200, { g: 3 }],
    ],
    memory: [
      [30, { mb: 64 }],
      [70, { mb: 256 }],
      [150, { mb: 1024 }],
    ],
    battery: [
      [25, { h: 4 }],
      [45, { h: 8 }],
      [80, { h: 12 }],
    ],
    screen: [
      [60, { fps: 15, q: 1 }],
      [110, { fps: 30, q: 2 }],
      [200, { fps: 60, q: 3 }],
    ],
    camera: [
      [40, { mp: 1 }],
      [80, { mp: 3 }],
      [150, { mp: 5 }],
    ],
  },
  laptop: {
    case: [
      [60, { q: 1 }],
      [100, { q: 2 }],
      [180, { q: 3 }],
    ],
    board: [
      [90, { q: 1 }],
      [150, { q: 2 }],
      [260, { q: 3 }],
    ],
    chip: [
      [120, { g: 1 }],
      [220, { g: 2 }],
      [400, { g: 3 }],
    ],
    memory: [
      [60, { mb: 128 }],
      [130, { mb: 512 }],
      [280, { mb: 2048 }],
    ],
    battery: [
      [45, { h: 2 }],
      [80, { h: 4 }],
      [140, { h: 6 }],
    ],
    screen: [
      [100, { fps: 30, q: 1 }],
      [180, { fps: 60, q: 2 }],
      [320, { fps: 75, q: 3 }],
    ],
    keyboard: [
      [20, { q: 1 }],
      [35, { q: 2 }],
      [60, { q: 3 }],
    ],
  },
  pc: {
    case: [
      [50, { q: 1 }],
      [90, { q: 2 }],
      [160, { q: 3 }],
    ],
    board: [
      [90, { q: 1 }],
      [150, { q: 2 }],
      [260, { q: 3 }],
    ],
    chip: [
      [150, { g: 1 }],
      [280, { g: 2 }],
      [500, { g: 3 }],
    ],
    memory: [
      [60, { mb: 128 }],
      [130, { mb: 512 }],
      [300, { mb: 2048 }],
    ],
    gpu: [
      [100, { fps: 15 }],
      [220, { fps: 30 }],
      [450, { fps: 60 }],
    ],
    psu: [
      [40, { q: 1 }],
      [70, { q: 2 }],
      [120, { q: 3 }],
    ],
  },
  watch: {
    case: [
      [40, { q: 1 }],
      [70, { q: 2 }],
      [120, { q: 3 }],
    ],
    board: [
      [60, { q: 1 }],
      [100, { q: 2 }],
      [170, { q: 3 }],
    ],
    chip: [
      [80, { g: 1 }],
      [150, { g: 2 }],
      [280, { g: 3 }],
    ],
    memory: [
      [40, { mb: 16 }],
      [90, { mb: 64 }],
      [190, { mb: 256 }],
    ],
    battery: [
      [35, { h: 24 }],
      [60, { h: 48 }],
      [110, { h: 96 }],
    ],
    screen: [
      [70, { fps: 15, q: 1 }],
      [130, { fps: 30, q: 2 }],
      [240, { fps: 60, q: 3 }],
    ],
    sensor: [
      [45, { q: 2 }, 2],
      [90, { q: 4 }, 3],
    ],
  },
  console: {
    case: [
      [70, { q: 1 }],
      [120, { q: 2 }],
      [210, { q: 3 }],
    ],
    board: [
      [120, { q: 1 }],
      [200, { q: 2 }],
      [340, { q: 3 }],
    ],
    chip: [
      [180, { g: 1 }],
      [330, { g: 2 }],
      [600, { g: 3 }],
    ],
    memory: [
      [80, { mb: 256 }],
      [170, { mb: 1024 }],
      [360, { mb: 4096 }],
    ],
    gpu: [
      [150, { fps: 30 }],
      [320, { fps: 60 }],
      [620, { fps: 120 }],
    ],
    psu: [
      [50, { q: 1 }],
      [90, { q: 2 }],
      [150, { q: 3 }],
    ],
  },
  drone: {
    case: [
      [60, { q: 1 }],
      [100, { q: 2 }],
      [180, { q: 3 }],
    ],
    board: [
      [80, { q: 1 }],
      [140, { q: 2 }],
      [240, { q: 3 }],
    ],
    chip: [
      [100, { g: 1 }],
      [190, { g: 2 }],
      [350, { g: 3 }],
    ],
    battery: [
      [60, { h: 0.3 }],
      [110, { h: 0.6 }],
      [200, { h: 1 }],
    ],
    motor: [
      [70, { q: 1 }],
      [130, { q: 2 }],
      [240, { q: 3 }],
    ],
    camera: [
      [60, { mp: 0.3 }, 2],
      [120, { mp: 2 }, 3],
    ],
    antenna: [
      [25, { q: 1 }],
      [50, { q: 2 }],
      [90, { q: 3 }],
    ],
  },
  vr: {
    case: [
      [80, { q: 1 }],
      [140, { q: 2 }],
      [250, { q: 3 }],
    ],
    board: [
      [130, { q: 1 }],
      [220, { q: 2 }],
      [370, { q: 3 }],
    ],
    chip: [
      [200, { g: 1 }],
      [360, { g: 2 }],
      [650, { g: 3 }],
    ],
    gpu: [
      [160, { fps: 30 }],
      [340, { fps: 60 }],
      [650, { fps: 90 }],
    ],
    battery: [
      [50, { h: 1 }],
      [90, { h: 2 }],
      [160, { h: 4 }],
    ],
    screen: [
      [140, { fps: 30, q: 1 }],
      [260, { fps: 60, q: 2 }],
      [470, { fps: 90, q: 3 }],
    ],
    lens: [
      [60, { q: 1 }],
      [120, { q: 2 }],
      [230, { q: 3 }],
    ],
  },
};
for (const [cat, slots] of Object.entries(TABLE))
  for (const [slot, rows] of Object.entries(slots))
    rows.forEach(([price, stats, tier], i) =>
      PARTS.push({
        id: `${cat}_${slot}${i + 1}`,
        cat,
        slot,
        price,
        stats,
        tier: tier ?? i + 1,
        ...(CATEGORIES.find((c) => c.id === cat).opt.includes(slot) && { optional: true }),
      }),
    );
const MP3_TIER = {
  case_metal: 2,
  board_pro: 2,
  chip_dac16: 2,
  mem_64: 2,
  bat_6h: 2,
  bat_10h: 3,
  lcd_mini: 2,
};
PARTS.forEach((p) => {
  if (MP3_TIER[p.id]) p.tier = MP3_TIER[p.id];
});
const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
const DEP = {
  motor: "board",
  chip: "board",
  memory: "chip",
  screen: "chip",
  camera: "chip",
  gpu: "chip",
  sensor: "chip",
  lens: "sensor",
  antenna: "board",
  battery: "case",
  keyboard: "board",
  psu: "case",
};
const AUTO = [
  { id: "autoBuy", cost: 300, req: null, icon: "🛒" },
  { id: "autoBuild", cost: 600, req: "autoBuy", icon: "🔧" },
  { id: "autoList", cost: 250, req: "autoBuild", icon: "🏷" },
  { id: "autoHawk", cost: 900, req: "autoList", icon: "📣" },
];
const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const slotsOf = (cat) => CAT[cat].slots;
const slots = () => slotsOf(S.cat);
const isOpt = (slot, cat = S.cat) => CAT[cat].opt.includes(slot);
const partsOf = (slot, cat = S.cat) => PARTS.filter((p) => p.cat === cat && p.slot === slot);
const tierOf = (p) => p.tier ?? 1;
const unlockedPart = (p) => tierOf(p) < 2 || !!S.tech[p.id];
const researchCost = (p) => Math.round(p.price * (tierOf(p) === 2 ? 4 : 8));
function reqsOf(p) {
  // research prerequisites: previous Mk of the same slot + the Mk of the part it depends on
  if (tierOf(p) < 2) return [];
  const top = (a) => a.sort((x, y) => tierOf(y) - tierOf(x))[0],
    r = [];
  const prev = top(
    PARTS.filter((x) => x.cat === p.cat && x.slot === p.slot && tierOf(x) >= 2 && tierOf(x) < tierOf(p)),
  );
  if (prev) r.push(prev.id);
  const dp =
    DEP[p.slot] &&
    top(
      PARTS.filter(
        (x) => x.cat === p.cat && x.slot === DEP[p.slot] && tierOf(x) >= 2 && tierOf(x) <= tierOf(p),
      ),
    );
  if (dp) r.push(dp.id);
  return r;
}
const depthOf = (p, memo) =>
  (memo[p.id] ??= tierOf(p) < 2 ? 0 : 1 + Math.max(0, ...reqsOf(p).map((id) => depthOf(PART[id], memo))));
const isOpenNode = (id) => {
  const a = AUTO.find((x) => x.id === id),
    p = PART[id];
  return a ? !a.req || !!S.tech[a.req] : !!p && isUnlocked(CAT[p.cat]) && reqsOf(p).every((r) => S.tech[r]);
};
const slotName = (sl, cat = S.cat) =>
  cat !== "mp3" && I18N.en["slot." + sl + "2"] ? t("slot." + sl + "2") : t("slot." + sl);
const partName = (p) =>
  I18N.en["part." + p.id] ? t("part." + p.id) : `${slotName(p.slot, p.cat)} Mk${tierOf(p)}`;
const bpDefault = (cat) =>
  Object.fromEntries(slotsOf(cat).map((sl) => [sl, isOpt(sl, cat) ? null : partsOf(sl, cat)[0].id]));

const LOCATIONS = [
  { id: "garage", rent: 0, traffic: 7, shelf: 10, col: "#7a88a3" },
  { id: "kiosk", rent: 350, traffic: 25, shelf: 40, col: "#ffb454" },
  { id: "shop", rent: 1400, traffic: 55, shelf: 120, col: "#5be3a1" },
  { id: "flagship", rent: 5200, traffic: 100, shelf: 400, col: "#5cc8ff" },
];
const LOC = (id) => LOCATIONS.find((l) => l.id === id);
const AD = { garage: 60, kiosk: 200, shop: 650, flagship: 2400 },
  adCost = () => AD[S.location];

const STAFF = [
  { id: "seller", salary: 180, mult: 1.5 },
  { id: "assembler", salary: 150, rate: 10 },
];
const SHIFTS = [
  { id: "day", base: 30, perHit: 3, energy: 30, speed: 1, duration: 12 },
  { id: "night", base: 45, perHit: 5, energy: 45, speed: 1.5, duration: 12 },
];
const SMS_DEFS = [
  // fires once; penalty reduces appeal of matching models until fixed
  { id: "battery", cats: ["mp3"], minSold: 8, penalty: 0.25, test: (m) => m.h < 6 },
  { id: "screen", cats: ["mp3"], minSold: 15, penalty: 0.2, test: (m) => !m.screen },
  { id: "phone", cats: ["mp3"], minSold: 40, penalty: 0.15, test: () => !isUnlocked(CATEGORIES[1]) },
  { id: "nocam", cats: ["phone"], minSold: 12, penalty: 0.2, test: (m) => !m.bp.camera },
  { id: "cam_mp", cats: ["camera"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 5 && m.mp < 1 },
  { id: "tab_mem", cats: ["tablet"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 4 && m.mb < 256 },
  { id: "lap_fps", cats: ["laptop"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 3 && m.fps < 60 },
  { id: "pc_fps", cats: ["pc"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 3 && m.fps < 30 },
  { id: "wat_fps", cats: ["watch"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 3 && m.fps < 30 },
  { id: "con_fps", cats: ["console"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 3 && m.fps < 60 },
  { id: "drn_h", cats: ["drone"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 2 && m.h < 0.6 },
  { id: "vr_fps", cats: ["vr"], minSold: 0, penalty: 0.2, test: (m) => m.sold >= 2 && m.fps < 60 },
  { id: "price", minSold: 12, penalty: 0.15, test: (m) => m.price > m.fair * 1.15 },
  { id: "old", minSold: 20, penalty: 0.1, test: (m) => fresh(m) < 0.8 },
  {
    id: "praise",
    minSold: 10,
    penalty: 0,
    good: true,
    test: (m) => (m.cat === "mp3" ? m.q >= 9 && m.h >= 6 : m.tier >= 2) && m.price <= m.fair * 1.1,
  },
];
const MARKET = { genDays: 75, size: 300, base: 8, step: 3.5 }; // a competitor generation every genDays; size = units/30 days
const COMPETITORS = [
  { id: "sonora", name: "Sonora", power: 34 },
  { id: "neotech", name: "NeoTech", power: 27 },
  { id: "kobra", name: "Kobra Audio", power: 19 },
];
const PEOPLE = ["#c46a6a", "#6a9bc4", "#8fbf6a", "#c4a46a", "#a06ac4"];
