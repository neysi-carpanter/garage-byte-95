"use strict";
/* =====================================================================
   ICONS (inline SVG mini-schemes)
   ===================================================================== */
const svg = (inner, s = 44) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${s}" height="${s}" style="filter:drop-shadow(0 1.5px 1.5px rgba(0,0,0,.5))">${inner}</svg>`;
const ICON = {
  case: (p, s) =>
    svg(
      `<rect x="9" y="3" width="30" height="42" rx="7" fill="${p.id === "case_metal" || tierOf(p) >= 2 ? "#b9c3d4" : "#4a7bd0"}" stroke="#000" stroke-opacity=".4"/><rect x="14" y="8" width="20" height="12" rx="2" fill="#000" fill-opacity=".35"/><circle cx="24" cy="32" r="7" fill="#000" fill-opacity=".25"/>`,
      s,
    ),
  board: (p, s) =>
    svg(
      `<rect x="5" y="9" width="38" height="30" rx="3" fill="${p.id === "board_pro" || tierOf(p) >= 3 ? "#18704a" : "#1f8a4c"}" stroke="${p.id === "board_pro" || tierOf(p) >= 3 ? "#e8c25a" : "#0b3d22"}" stroke-width="2"/><path d="M10 16h12v8h10M10 32h16M30 16h8M30 28h8v6" stroke="#9fe3b4" fill="none" stroke-width="1.6"/><circle cx="10" cy="16" r="1.8" fill="#e8c25a"/><circle cx="38" cy="16" r="1.8" fill="#e8c25a"/><circle cx="26" cy="32" r="1.8" fill="#e8c25a"/>`,
      s,
    ),
  chip: (p, s) =>
    svg(
      `${[0, 1, 2, 3].map((i) => `<path d="M${15 + i * 6} 8v6M${15 + i * 6} 34v6M8 ${15 + i * 6}h6M34 ${15 + i * 6}h6" stroke="#c9d2e3" stroke-width="2"/>`).join("")}<rect x="14" y="14" width="20" height="20" rx="2" fill="#1d222c" stroke="#5b6780"/><text x="24" y="27.5" font-size="8" fill="${p.id === "chip_dac16" ? "#e8c25a" : "#9fb0cc"}" text-anchor="middle" font-family="monospace">${p.id === "chip_dac16" ? "16b" : "8b"}</text>`,
      s,
    ),
  memory: (p, s) =>
    svg(
      `<path d="M11 5h18l8 8v30H11z" fill="#2a5fb0" stroke="#0a2a5a" stroke-width="1.5"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${14 + i * 4.6}" y="37" width="3" height="6" fill="#e8c25a"/>`).join("")}<text x="24" y="26" font-size="9" fill="#dbe7ff" text-anchor="middle" font-family="monospace">${p.stats.mb}</text>`,
      s,
    ),
  buttons: (p, s) =>
    svg(
      `<circle cx="24" cy="24" r="16" fill="#2b3342" stroke="#5b6780"/><circle cx="24" cy="24" r="6" fill="#ffb454"/><path d="M24 10l-4 5h8zM24 38l-4-5h8zM10 24l5-4v8zM38 24l-5-4v8z" fill="#c9d2e3"/>`,
      s,
    ),
  jack: (p, s) =>
    svg(
      `<circle cx="24" cy="26" r="14" fill="#6c778c" stroke="#2b3342" stroke-width="2"/><circle cx="24" cy="26" r="6" fill="#0d1017"/><rect x="22.5" y="2" width="3" height="10" fill="#9fb0cc"/>`,
      s,
    ),
  battery: (p, s) =>
    svg(
      `<rect x="12" y="8" width="24" height="34" rx="3" fill="#232a38" stroke="#9fb0cc" stroke-width="2"/><rect x="20" y="4" width="8" height="4" fill="#9fb0cc"/>${Array.from({ length: p.stats.h >= 10 ? 3 : p.stats.h >= 6 ? 2 : 1 }, (_, i) => `<rect x="16" y="${34 - i * 9}" width="16" height="6" rx="1" fill="#5be3a1"/>`).join("")}`,
      s,
    ),
  screen: (p, s) =>
    svg(
      `<rect x="6" y="10" width="36" height="28" rx="3" fill="#0f3b3a" stroke="#5be3a1"/><text x="24" y="24" font-size="5.5" fill="#5be3a1" text-anchor="middle" font-family="monospace">♪ TRACK 01</text><rect x="12" y="29" width="24" height="3" fill="#5be3a1" fill-opacity=".5"/>`,
      s,
    ),
};
Object.assign(ICON, {
  camera: (p, s) =>
    svg(
      `<rect x="8" y="14" width="32" height="26" rx="4" fill="#2b3342" stroke="#5b6780" stroke-width="2"/><circle cx="24" cy="27" r="9" fill="#0d1017" stroke="#9fb0cc" stroke-width="2"/><circle cx="24" cy="27" r="4" fill="#3a6ea8"/><rect x="31" y="9" width="7" height="5" fill="#9fb0cc"/>`,
      s,
    ),
  lens: (p, s) =>
    svg(
      `<circle cx="24" cy="24" r="19" fill="#1a1f2c" stroke="#9fb0cc" stroke-width="3"/><circle cx="24" cy="24" r="12" fill="#0d1017" stroke="#5b6780" stroke-width="2"/><circle cx="24" cy="24" r="6" fill="#3a6ea8"/><circle cx="20" cy="20" r="2" fill="#fff" fill-opacity=".6"/>`,
      s,
    ),
  sensor: (p, s) =>
    svg(
      `<rect x="8" y="8" width="32" height="32" rx="3" fill="#1f8a4c" stroke="#0b3d22" stroke-width="2"/><rect x="14" y="14" width="20" height="20" fill="#0d1017" stroke="#5be3a1"/><path d="M14 24h20M24 14v20" stroke="#5be3a1" stroke-opacity=".5"/>`,
      s,
    ),
  antenna: (p, s) =>
    svg(
      `<rect x="22" y="14" width="4" height="30" rx="2" fill="#9fb0cc"/><path d="M13 10a16 16 0 0 1 22 0M17 15a10 10 0 0 1 14 0" fill="none" stroke="#5be3a1" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="8" r="2" fill="#5be3a1"/>`,
      s,
    ),
  keyboard: (p, s) =>
    svg(
      `<rect x="3" y="12" width="42" height="24" rx="3" fill="#2b3342" stroke="#5b6780"/>${[0, 1, 2].map((r) => Array.from({ length: 7 }, (_, c) => `<rect x="${6 + c * 5.4}" y="${15 + r * 6.5}" width="4" height="4.5" rx="1" fill="#c9d2e3"/>`).join("")).join("")}`,
      s,
    ),
  gpu: (p, s) =>
    svg(
      `<rect x="3" y="12" width="42" height="22" rx="2" fill="#1d222c" stroke="#5b6780"/><circle cx="16" cy="23" r="7" fill="#0d1017" stroke="#9fb0cc"/><circle cx="32" cy="23" r="7" fill="#0d1017" stroke="#9fb0cc"/><rect x="6" y="34" width="30" height="5" fill="#e8c25a"/>`,
      s,
    ),
  psu: (p, s) =>
    svg(
      `<rect x="6" y="10" width="36" height="28" rx="3" fill="#2b3342" stroke="#9fb0cc" stroke-width="2"/><circle cx="24" cy="24" r="9" fill="#0d1017" stroke="#5b6780"/><path d="M24 15v18M15 24h18" stroke="#5b6780"/><rect x="36" y="14" width="6" height="4" fill="#ffb454"/>`,
      s,
    ),
});
const _scrIcon = ICON.screen;
Object.assign(ICON, {
  motor: (p, s) =>
    svg(
      `<circle cx="24" cy="24" r="19" fill="#1d2433" stroke="#566480" stroke-width="2"/><circle cx="24" cy="24" r="9" fill="#2a3348" stroke="#9fb0cc" stroke-width="1.6"/><circle cx="24" cy="24" r="3" fill="#ffb454"/>${[0, 120, 240].map((a) => `<path d="M24 24L${(24 + 17 * Math.cos((a + 20) * 0.01745)).toFixed(1)} ${(24 + 17 * Math.sin((a + 20) * 0.01745)).toFixed(1)}" stroke="#9fb0cc" stroke-width="3" stroke-linecap="round"/>`).join("")}`,
      s,
    ),
  chip: (p, s) => {
    const g = p.stats.g || 1,
      gold = "#e8c25a";
    return svg(
      `${Array.from({ length: 7 }, (_, i) => `<rect x="${9 + i * 4.4}" y="4" width="2" height="6" fill="${gold}"/><rect x="${9 + i * 4.4}" y="38" width="2" height="6" fill="${gold}"/><rect x="4" y="${9 + i * 4.4}" width="6" height="2" fill="${gold}"/><rect x="38" y="${9 + i * 4.4}" width="6" height="2" fill="${gold}"/>`).join("")}
      <rect x="9" y="9" width="30" height="30" rx="3" fill="#1a1f2b" stroke="#566480" stroke-width="1.5"/>${g >= 2 ? `<rect x="12" y="12" width="24" height="24" rx="2" fill="#aab6cc" stroke="#6b7690"/>` : ""}
      <rect x="9" y="9" width="30" height="30" rx="3" fill="#fff" opacity=".07"/><circle cx="13.5" cy="13.5" r="1.6" fill="${g >= 2 ? "#566480" : "#ffb454"}"/>
      <text x="24" y="28" font-size="${g >= 3 ? 10 : 11}" font-weight="700" fill="${g >= 2 ? "#1a1f2b" : "#ffb454"}" text-anchor="middle" font-family="monospace">${g >= 3 ? "G" + g + "+" : "G" + g}</text>`,
      s,
    );
  },
  memory: (p, s) => {
    const mb = p.stats.mb || 0,
      lab = mb >= 1024 ? mb / 1024 + "GB" : mb + "MB";
    return svg(
      `<rect x="2" y="12" width="44" height="22" rx="2" fill="#2a5fb0" stroke="#0a2a5a" stroke-width="1.5"/>${[0, 1, 2, 3].map((i) => `<rect x="${5 + i * 10}" y="15" width="8" height="8" rx="1" fill="#15181f"/>`).join("")}
      ${Array.from({ length: 18 }, (_, i) => `<rect x="${4 + i * 2.35}" y="34" width="1.5" height="5" fill="#e8c25a"/>`).join("")}<path d="M22 34v3h3v-3" fill="#0d1017"/>
      <text x="24" y="31" font-size="7" font-weight="700" fill="#dbe7ff" text-anchor="middle" font-family="monospace">${lab}</text><rect x="2" y="12" width="44" height="6" rx="2" fill="#fff" opacity=".12"/>`,
      s,
    );
  },
  gpu: (p, s) => {
    const n = Math.min(3, tierOf(p));
    return svg(
      `<rect x="2" y="12" width="44" height="24" rx="2" fill="${n >= 3 ? "#7a1f2a" : "#1f2a44"}" stroke="#566480" stroke-width="1.2"/>${Array.from(
        { length: Math.min(3, n + 1) },
        (_, i) => {
          const cx = 24 - (Math.min(3, n + 1) - 1) * 7.5 + i * 15;
          return `<circle cx="${cx}" cy="24" r="6" fill="#0d1017" stroke="#9fb0cc" stroke-width="1.2"/>${[0, 60, 120].map((a) => `<path d="M${cx} 24l${(5 * Math.cos(a * 0.01745)).toFixed(1)} ${(5 * Math.sin(a * 0.01745)).toFixed(1)}" stroke="#5b6780" stroke-width="2.2"/>`).join("")}<circle cx="${cx}" cy="24" r="1.4" fill="#9fb0cc"/>`;
        },
      ).join("")}
      <rect x="2" y="36" width="44" height="3" fill="#e8c25a"/><rect x="0" y="9" width="3" height="30" fill="#c9d2e3"/><rect x="2" y="12" width="44" height="5" rx="2" fill="#fff" opacity=".1"/>`,
      s,
    );
  },
  screen: (p, s) => {
    if (p.cat === "mp3") return _scrIcon(p, s);
    const n = tierOf(p);
    return svg(
      `<rect x="4" y="7" width="40" height="30" rx="3" fill="#1a1f2b" stroke="#566480" stroke-width="1.5"/><rect x="7" y="10" width="34" height="24" rx="1.5" fill="#0b2e2d"/>
      ${Array.from({ length: 3 + n }, (_, i) => `<rect x="10" y="${13 + i * 4.2}" width="${[22, 15, 26, 11, 20, 17][i % 6]}" height="2" fill="${i % 3 === 2 ? "#ffb454" : "#5be3a1"}" opacity=".85"/>`).join("")}
      <rect x="7" y="10" width="34" height="9" rx="1.5" fill="#fff" opacity=".08"/><rect x="18" y="38" width="12" height="4" fill="#566480"/><rect x="13" y="42" width="22" height="2.5" rx="1" fill="#566480"/>`,
      s,
    );
  },
});
function deviceIcon(bp, h = 96, cat = "mp3") {
  if (cat === "mp3") return mp3Icon(bp, h);
  const hi = tierOf(PART[bp.case] || {}) >= 2,
    body = hi ? "#b9c3d4" : "#4a7bd0",
    edge = hi ? "#6b7690" : "#254a8a",
    st = `stroke="${edge}" stroke-width="1.2"`;
  const sc = (x, y, w, hh) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="2" fill="#0b2e2d" stroke="#5be3a1" stroke-opacity=".6"/>`;
  const apps = (x, y, cols, rows, sz, gap) =>
    Array.from(
      { length: cols * rows },
      (_, i) =>
        `<rect x="${x + (i % cols) * (sz + gap)}" y="${y + ((i / cols) | 0) * (sz + gap)}" width="${sz}" height="${sz}" rx="1.4" fill="${["#5be3a1", "#ffb454", "#5cc8ff", "#ff8a8a"][i % 4]}" opacity=".85"/>`,
    ).join("");
  const sh = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="2.6" fill="#000" opacity=".35"/>`,
    gl = (r) => `<rect ${r} fill="url(#hl)" pointer-events="none"/>`;
  const lens = (cx, cy, r) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#12161f" stroke="#9fb0cc" stroke-width="2.2"/><circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="#1c3558"/><circle cx="${cx}" cy="${cy}" r="${r * 0.32}" fill="#3a6ea8"/><circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${r * 0.14}" fill="#fff" opacity=".85"/>`;
  const keys = (x, y, cols, rows, w, hh, gx, gy) =>
    Array.from(
      { length: cols * rows },
      (_, i) =>
        `<rect x="${x + (i % cols) * gx}" y="${y + ((i / cols) | 0) * gy}" width="${w}" height="${hh}" rx=".8" fill="#dfe6f3" opacity=".8"/>`,
    ).join("");
  const shapes = {
    watch: `${sh(36, 69, 15)}<rect x="27" y="2" width="18" height="22" rx="4" fill="#2a3040" ${st}/><rect x="27" y="48" width="18" height="22" rx="4" fill="#2a3040" ${st}/>
      <rect x="17" y="17" width="38" height="38" rx="11" fill="${body}" ${st}/>${gl('x="17" y="17" width="38" height="38" rx="11"')}<rect x="55" y="31" width="3.5" height="8" rx="1.5" fill="#9fb0cc"/>
      <rect x="21" y="21" width="30" height="30" rx="8" fill="#08201f" stroke="#5be3a1" stroke-opacity=".6"/><text x="36" y="38" font-size="10" font-weight="700" fill="#5be3a1" text-anchor="middle" font-family="monospace">10:09</text>
      <path d="M26 44a10 10 0 0 1 20 0" fill="none" stroke="#ffb454" stroke-width="2" stroke-linecap="round"/>${bp.sensor ? '<circle cx="36" cy="47" r="1.6" fill="#ff6b6b"/>' : ""}`,
    console: `${sh(34, 66, 30)}<rect x="3" y="34" width="46" height="28" rx="5" fill="${body}" ${st}/>${gl('x="3" y="34" width="46" height="28" rx="5"')}<rect x="8" y="41" width="30" height="3" rx="1.5" fill="#000" opacity=".5"/>
      <circle cx="43" cy="42" r="2" fill="#39ff88"/><circle cx="43" cy="49" r="3" fill="none" stroke="#000" stroke-opacity=".5"/><rect x="8" y="54" width="34" height="2" fill="#000" opacity=".25"/>
      <path d="M50 30c-6 0-9 6-10 13s1 11 6 11c3 0 4-3 8-3s5 3 8 3c5 0 7-4 6-11s-4-13-10-13z" fill="#2a3040" stroke="#566480" stroke-width="1.2" transform="translate(0 -6) scale(.78) translate(14 2)"/>
      <circle cx="56" cy="30" r="1.6" fill="#ffb454"/><circle cx="61" cy="27" r="1.6" fill="#5be3a1"/><circle cx="52" cy="31" r="2.6" fill="#0f1218"/>`,
    drone: `${sh(36, 68, 22)}<path d="M20 22l32 28M52 22L20 50" stroke="#566480" stroke-width="3.5" stroke-linecap="round"/>${[
      [18],
      [18],
      [54],
      [54],
    ]
      .map(
        ([x, y]) =>
          `<ellipse cx="${x}" cy="${y}" rx="11" ry="3" fill="#9fb0cc" opacity=".55"/><circle cx="${x}" cy="${y}" r="3.4" fill="#222a3a" stroke="#9fb0cc"/>`,
      )
      .join("")}
      <rect x="27" y="29" width="18" height="14" rx="4" fill="${body}" ${st}/>${gl('x="27" y="29" width="18" height="14" rx="4"')}<circle cx="36" cy="36" r="2.4" fill="#39ff88"/>${bp.camera ? '<circle cx="36" cy="46" r="3.6" fill="#12161f" stroke="#9fb0cc" stroke-width="1.2"/><circle cx="35" cy="45" r="1" fill="#fff"/>' : ""}`,
    vr: `${sh(36, 64, 28)}<path d="M9 30C9 8 63 8 63 30" fill="none" stroke="#2a3040" stroke-width="5" stroke-linecap="round"/><rect x="7" y="24" width="58" height="30" rx="9" fill="${body}" ${st}/>${gl('x="7" y="24" width="58" height="30" rx="9"')}
      <rect x="11" y="28" width="50" height="22" rx="6" fill="#0f1218"/>${[24, 48].map((x) => `<circle cx="${x}" cy="39" r="8.5" fill="#12161f" stroke="#9fb0cc" stroke-width="1.8"/><circle cx="${x}" cy="39" r="5" fill="#1c3558"/><circle cx="${x - 1.8}" cy="37" r="1.4" fill="#fff" opacity=".8"/>`).join("")}<path d="M32 54q4 5 8 0" fill="#0f1218"/>`,
    phone: `${sh(36, 69, 15)}<rect x="23" y="3" width="26" height="64" rx="6" fill="${body}" ${st}/>${gl('x="23" y="3" width="26" height="64" rx="6"')}${sc(26, 10, 20, 40)}${apps(28.5, 13, 3, 4, 4.6, 1.8)}
      <rect x="31" y="6" width="10" height="1.8" rx=".9" fill="#000" opacity=".55"/><circle cx="36" cy="58" r="3.4" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.2"/>
      ${bp.camera ? '<circle cx="44" cy="6.5" r="1.8" fill="#12161f" stroke="#9fb0cc" stroke-width=".6"/>' : ""}${tierOf(PART[bp.case] || {}) < 2 ? `<rect x="43" y="-1" width="2.4" height="5" rx="1" fill="#9fb0cc"/>` : ""}`,
    tablet: `${sh(36, 69, 27)}<rect x="8" y="7" width="56" height="58" rx="6" fill="${body}" ${st}/>${gl('x="8" y="7" width="56" height="58" rx="6"')}${sc(12, 11, 48, 50)}${apps(16, 15, 6, 4, 6, 1.6)}
      <rect x="16" y="46" width="40" height="3" rx="1.5" fill="#5be3a1" opacity=".35"/><rect x="16" y="46" width="22" height="3" rx="1.5" fill="#ffb454"/>${bp.camera ? '<circle cx="36" cy="9" r="1.6" fill="#12161f" stroke="#9fb0cc" stroke-width=".5"/>' : ""}<circle cx="62" cy="36" r="1.2" fill="#000" opacity=".4"/>`,
    camera: `${sh(36, 64, 31)}<rect x="6" y="20" width="60" height="40" rx="6" fill="${body}" ${st}/>${gl('x="6" y="20" width="60" height="40" rx="6"')}<rect x="40" y="13" width="18" height="9" rx="2" fill="#9fb0cc" ${st}/><rect x="14" y="14" width="10" height="7" rx="1.5" fill="${hi ? "#8a96ad" : "#2a4f95"}"/>
      <rect x="7" y="26" width="10" height="30" rx="3" fill="#000" opacity=".28"/><rect x="48" y="24" width="12" height="7" rx="1.5" fill="#e8f2ff" opacity=".85"/><circle cx="62" cy="24" r="2" fill="#ff6b6b"/>${lens(36, 41, 15)}`,
    laptop: `${sh(36, 62, 33)}<rect x="12" y="8" width="48" height="36" rx="3.5" fill="${body}" ${st}/>${gl('x="12" y="8" width="48" height="36" rx="3.5"')}${sc(15, 11, 42, 29)}
      <rect x="19" y="17" width="20" height="2" fill="#5be3a1"/><rect x="19" y="22" width="30" height="2" fill="#5be3a1" opacity=".55"/><rect x="19" y="27" width="14" height="2" fill="#ffb454"/>
      <path d="M3 47h66l-5 11H8z" fill="${body}" ${st}/>${keys(11, 49.4, 12, 2, 3.8, 2.2, 4.2, 3.4)}<rect x="29" y="55" width="14" height="2" rx="1" fill="#000" opacity=".3"/>`,
    pc: `${sh(36, 68, 30)}<rect x="3" y="14" width="36" height="30" rx="3.5" fill="${body}" ${st}/>${gl('x="3" y="14" width="36" height="30" rx="3.5"')}${sc(6, 17, 30, 22)}<text x="9" y="27" font-size="6" fill="#5be3a1" font-family="monospace">C:\\&gt;_</text>
      <rect x="9" y="44" width="18" height="4" fill="${body}" ${st}/><rect x="4" y="48" width="28" height="3" rx="1.5" fill="${body}" ${st}/>
      <rect x="42" y="6" width="26" height="60" rx="3" fill="${body}" ${st}/>${gl('x="42" y="6" width="26" height="60" rx="3"')}${[0, 1, 2].map((i) => `<rect x="45" y="${10 + i * 8}" width="20" height="5.5" rx="1" fill="#000" opacity=".4"/>`).join("")}
      <rect x="47" y="36" width="12" height="2.2" fill="#000" opacity=".6"/><circle cx="50" cy="54" r="3" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.2"/><circle cx="60" cy="54" r="1.6" fill="#39ff88"/><rect x="46" y="60" width="18" height="2" fill="#000" opacity=".3"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72" width="${h}" height="${h}"><defs><linearGradient id="hl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>${shapes[cat]}</svg>`;
}
function mp3Icon(bp, h = 96) {
  const body = bp.case === "case_metal" ? "#b9c3d4" : "#4a7bd0";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 72" width="${h * 0.67}" height="${h}"><rect x="4" y="2" width="40" height="68" rx="8" fill="${body}" stroke="#000" stroke-opacity=".4"/>
    ${bp.screen ? `<rect x="10" y="8" width="28" height="18" rx="2" fill="#0f3b3a"/><rect x="13" y="12" width="20" height="2" fill="#5be3a1"/><rect x="13" y="17" width="12" height="2" fill="#5be3a1" fill-opacity=".6"/>` : `<rect x="10" y="8" width="28" height="10" rx="2" fill="#000" fill-opacity=".3"/>`}
    <circle cx="24" cy="48" r="14" fill="#000" fill-opacity=".25"/><circle cx="24" cy="48" r="5" fill="${bp.board === "board_pro" ? "#e8c25a" : body}" stroke="#0005"/><rect x="20" y="67" width="8" height="3" fill="#222"/></svg>`;
}
const LOC_ICON = {
  garage: `<path d="M4 38V18l20-10 20 10v20z" fill="#2b3342" stroke="#5b6780" stroke-width="2"/><rect x="12" y="22" width="24" height="16" fill="#0d1017"/><path d="M12 26h24M12 30h24M12 34h24" stroke="#3a455e"/>`,
  kiosk: `<rect x="8" y="22" width="32" height="18" fill="#2b3342" stroke="#5b6780" stroke-width="2"/><path d="M6 22l4-10h28l4 10z" fill="#ffb454"/><path d="M14 12l-2 10M22 12l-1 10M30 12l1 10M38 12l-2 10" stroke="#7a4d12"/><rect x="14" y="27" width="20" height="8" fill="#0d1017"/>`,
  shop: `<rect x="6" y="14" width="36" height="26" fill="#2b3342" stroke="#5b6780" stroke-width="2"/><path d="M4 14h40v6H4z" fill="#5be3a1"/><rect x="11" y="25" width="14" height="15" fill="#0d1017"/><rect x="29" y="25" width="9" height="8" fill="#16384a"/>`,
  flagship: `<rect x="5" y="8" width="38" height="32" fill="#2b3342" stroke="#5cc8ff" stroke-width="2"/><rect x="9" y="12" width="30" height="6" fill="#5cc8ff"/><rect x="9" y="22" width="12" height="18" fill="#0d1017"/><rect x="25" y="22" width="14" height="12" fill="#16384a"/><circle cx="24" cy="4" r="2" fill="#ffb454"/>`,
};
