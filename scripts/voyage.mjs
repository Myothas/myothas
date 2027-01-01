// Draws the contribution calendar as the cargo of a container ship.
//
// One container is one day, one stack is one week (Sunday at the bottom).
// Dark theme: a winter night off Stockholm. Light theme: a summer day.
//
// GitHub serves these files with `default-src 'none'; style-src 'unsafe-inline'`,
// so there are no scripts, no fonts and no embedded images in the output:
// letters are outlines (glyphs.json) and everything moves with CSS.

import { readFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const FONTS = load("./glyphs.json");
const LOGO = load("./ankra-logo.json");

const W = 1280;
const H = 640;
const HORIZON = 300;
const DECK = 453;
const WATERLINE = 522;
const COLS = 53;
const CARGO = { x: 192, px: 17.9, py: 16.6, w: 17, h: 15.8, dx: 7, dy: -5 };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const THEMES = {
  dark: {
    sky: ["#040714", "#08112b", "#0f2747", "#1d4d63"],
    water: ["#123449", "#0a1d31", "#060f1e"],
    waves: ["#0b2236", "#091a2c", "#060f1d"],
    crest: "#6fb7c9",
    ramp: ["#2a3a6b", "#4b439b", "#8b48b2", "#d3548f", "#ff8160", "#ffc76d", "#fff3cb"],
    hull: ["#22304f", "#131c33"],
    hullEdge: "#4d6391",
    boot: "#a8323f",
    house: "#d5dded",
    houseShade: "#8e9cba",
    glassOn: "#ffd78a",
    glassOff: "#3d4a68",
    livery: "#f4f7ff",
    city: ["#1b3853", "#22435d", "#16314b"],
    roof: "#0f2439",
    cityLight: "#ffcf87",
    rock: "#0b1c2c",
    pine: ["#0d2530", "#0a1f29"],
    title: "#ffffff",
    sub: "#c6d6ea",
    muted: "#9db2cc",
    hullText: "#9fb1d3",
  },
  light: {
    sky: ["#5aa9e6", "#8cc8f0", "#c3e4f5", "#f4efdc"],
    water: ["#5fb2cf", "#2f86b4", "#1c5f90"],
    waves: ["#3a93bd", "#2a7cab", "#1a5a8a"],
    crest: "#ffffff",
    ramp: ["#ffe9b8", "#ffcb78", "#ff9c55", "#ef6450", "#c83a63", "#8a2a6d", "#4d1b5c"],
    hull: ["#2b4a86", "#1b3262"],
    hullEdge: "#7d9ad0",
    boot: "#c8414b",
    house: "#ffffff",
    houseShade: "#c9d5e6",
    glassOn: "#4b7cab",
    glassOff: "#4b7cab",
    livery: "#ffffff",
    city: ["#d9a066", "#c97b5a", "#e6c98f"],
    roof: "#7f6a66",
    cityLight: "#8a6a55",
    rock: "#9c9a92",
    pine: ["#3f7a58", "#33694c"],
    title: "#0b2344",
    sub: "#12345f",
    muted: "#e4f2fb",
    hullText: "#c9d8f2",
  },
};

// ---------- small helpers ----------

const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
const mix = (a, b, t) => {
  const [p, q] = [rgb(a), rgb(b)];
  return hex(p.map((v, i) => v + (q[i] - v) * t));
};
const ramp = (stops, t) => {
  const p = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(p));
  return mix(stops[i], stops[i + 1], p - i);
};

function measure(font, string, size, spacing = 0) {
  const { glyphs, kern } = FONTS[font];
  let width = 0;
  [...string].forEach((ch, i, all) => {
    if (!glyphs[ch]) throw new Error(`no outline for "${ch}"`);
    width += glyphs[ch][0] + spacing + (kern[ch + all[i + 1]] ?? 0);
  });
  return (width * size) / 1000;
}

function text(font, string, size, x, y, { fill, anchor = "start", spacing = 0, opacity } = {}) {
  const { glyphs, kern } = FONTS[font];
  const width = measure(font, string, size, spacing);
  const left = anchor === "end" ? x - width : anchor === "middle" ? x - width / 2 : x;
  let pen = 0;
  const body = [...string].map((ch, i, all) => {
    const d = glyphs[ch][1];
    const at = pen;
    pen += glyphs[ch][0] + spacing + (kern[ch + all[i + 1]] ?? 0);
    return d ? `<path transform="translate(${at})" d="${d}"/>` : "";
  });
  const extra = opacity ? ` opacity="${opacity}"` : "";
  return `<g fill="${fill}"${extra} transform="translate(${r1(left)} ${r1(y)}) scale(${size / 1000})">${body.join("")}</g>`;
}

const logo = (part, x, y, height, fill) => {
  const { h, body } = LOGO[part];
  return `<g fill="${fill}" transform="translate(${r1(x)} ${r1(y)}) scale(${(height / h).toFixed(4)})">${body}</g>`;
};

const gradient = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${dir}>${stops
    .map(([at, color, op = 1]) => `<stop offset="${at}" stop-color="${color}"${op < 1 ? ` stop-opacity="${op}"` : ""}/>`)
    .join("")}</linearGradient>`;

const glow = (id, color, core = 1, focus = "") =>
  `<radialGradient id="${id}"${focus}><stop offset="0" stop-color="${color}" stop-opacity="${core}"/><stop offset=".45" stop-color="${color}" stop-opacity="${r1(core * 3.4) / 10}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

// A strip of scenery drawn twice, so it can scroll by exactly its own width.
const scroll = (id, width, seconds, body) =>
  `<g class="scroll" style="--w:-${width}px;animation-duration:${seconds}s"><g id="${id}">${body}</g><use href="#${id}" x="${width}"/></g>`;

// ---------- sky ----------

function nightSky() {
  const rnd = random(7);
  const stars = [[], [], []];
  for (let i = 0; i < 150; i++) {
    const y = rnd() ** 1.5 * 265;
    const r = rnd() < 0.1 ? 1.5 : 0.5 + rnd() * 0.6;
    stars[i % 3].push(`<circle cx="${r1(rnd() * W)}" cy="${r1(y)}" r="${r1(r)}"/>`);
  }

  // Each ray is an ellipse whose gradient is brightest near its foot, which is
  // how a real curtain looks. Soft edges come from the gradient, not a filter.
  const curtain = (seed, { fill, from, to, step, base, sway, tall, width, alpha }) => {
    const wobble = random(seed);
    const groups = [[], [], [], []];
    const phase = wobble() * 6;
    let i = 0;
    for (let x = from; x < to; x += step * (0.7 + wobble() * 0.6), i++) {
      const u = (x - from) / (to - from);
      const foot = base + Math.sin(u * 7.5 + phase) * sway + Math.sin(u * 17 + phase * 2) * sway * 0.35;
      const height = tall * (0.55 + 0.45 * Math.sin(u * 23 + phase) ** 2 + wobble() * 0.35);
      const edge = Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.6;
      const op = alpha * edge * (0.45 + wobble() * 0.55);
      groups[i % 4].push(
        `<ellipse cx="${r1(x)}" cy="${r1(foot - height / 2)}" rx="${r1(width * (0.7 + wobble() * 0.8))}" ry="${r1(height / 2)}" fill="url(#${fill})" opacity="${r1(op * 10) / 10}"/>`,
      );
    }
    return groups.map((g, k) => `<g class="ray r${k}">${g.join("")}</g>`).join("");
  };

  return [
    ...stars.map((s, i) => `<g fill="#dfeaff" class="tw t${i}">${s.join("")}</g>`),
    `<g class="aurora a0">${curtain(21, { fill: "violet", from: 380, to: 1330, step: 15, base: 168, sway: 26, tall: 200, width: 30, alpha: 0.5 })}</g>`,
    `<g class="aurora a1">${curtain(4, { fill: "green", from: 430, to: 1330, step: 9, base: 205, sway: 30, tall: 190, width: 17, alpha: 0.75 })}</g>`,
    `<g class="aurora a2">${curtain(33, { fill: "teal", from: -60, to: 760, step: 13, base: 246, sway: 18, tall: 130, width: 22, alpha: 0.42 })}</g>`,
    `<g class="shoot"><path d="M0 0L-120 34" stroke="url(#trail)" stroke-width="2" stroke-linecap="round"/></g>`,
  ].join("");
}

function daySky() {
  const cloud = (x, y, s, c) =>
    `<g class="cloud" style="animation-duration:${c}s"><g transform="translate(${x} ${y}) scale(${s})" fill="#fff"><path opacity=".92" d="M-92 20C-118 20-118-12-90-12C-88-34-58-42-42-26C-30-56 20-56 30-24C50-38 84-26 80-2C106-4 108 20 84 20Z"/><path opacity=".35" fill="#a9cfe8" d="M-92 20C-104 20-110 12-109 5C-70 14 40 14 101 6C102 14 96 20 84 20Z"/></g></g>`;
  const gull = (x, y, s, d) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><g class="gull" style="animation-delay:-${d}s"><path class="flap" style="animation-delay:-${d}s" d="M-16 -5C-10 -11-4 -7 0 0C4 -7 10 -11 16 -5" fill="none" stroke="#33506e" stroke-width="2.6" stroke-linecap="round"/></g></g>`;
  return [
    `<circle cx="960" cy="104" r="190" fill="url(#sun)"/><circle cx="960" cy="104" r="38" fill="#fff6d2"/>`,
    cloud(700, 74, 0.8, 190),
    cloud(1210, 210, 0.95, 150),
    cloud(560, 222, 0.5, 230),
    gull(742, 176, 1, 0.3),
    gull(786, 198, 0.75, 1.1),
    gull(700, 205, 0.6, 1.9),
  ].join("");
}

// ---------- Stockholm ----------

function city(t, night) {
  const rnd = random(12);
  const width = 1800;
  const shapes = [];
  const lights = [[], [], []];
  const y = HORIZON + 2;
  const add = (d, fill) => shapes.push(`<path d="${d}" fill="${fill}"/>`);
  const windows = (x, top, w, h, gx = 6, gy = 7, chance = night ? 0.5 : 0.8) => {
    for (let wx = x + 3; wx < x + w - 3; wx += gx)
      for (let wy = top + 4; wy < y - 5; wy += gy)
        if (wy < top + h && rnd() < chance) lights[Math.floor(rnd() * 3)].push(`M${r1(wx)} ${r1(wy)}h2v2.8h-2z`);
  };
  const tone = () => t.city[Math.floor(rnd() * t.city.length)];

  // old town houses, with the odd stepped or pitched roof
  const houses = (from, to, low, high) => {
    for (let x = from; x < to; ) {
      const w = 15 + rnd() * 17;
      const h = low + rnd() * (high - low);
      const top = y - h;
      add(`M${r1(x)} ${y}V${r1(top)}h${r1(w)}V${y}z`, tone());
      const k = rnd();
      if (k < 0.55) add(`M${r1(x - 1)} ${r1(top)}l${r1(w / 2 + 1)}-${r1(6 + rnd() * 5)}l${r1(w / 2 + 1)} ${r1(6)}V${r1(top + 0.5)}z`, t.roof);
      else add(`M${r1(x)} ${r1(top)}l3-5h${r1(w - 6)}l3 5z`, t.roof);
      windows(x, top, w, h);
      x += w;
    }
  };
  houses(40, 262, 16, 32);
  houses(430, 760, 20, 40);
  houses(900, 1180, 16, 34);
  houses(1290, 1470, 14, 30);
  houses(1600, 1760, 14, 28);

  const spire = (x, w, h, tip, fill = t.city[1], cap = t.roof) => {
    add(`M${x - w / 2} ${y}V${y - h}h${w}V${y}z`, fill);
    add(`M${x - w / 2 - 1} ${y - h}L${x - w / 4} ${y - h - tip * 0.3}L${x} ${y - h - tip}L${x + w / 4} ${y - h - tip * 0.3}L${x + w / 2 + 1} ${y - h}z`, cap);
  };

  // City Hall: the brick tower, the open lantern and the three crowns
  {
    const x = 352;
    const brick = night ? "#3b4a63" : "#a6553f";
    add(`M${x - 74} ${y}v-27h92v27z`, brick);
    add(`M${x - 76} ${y - 27}l6-8h82l6 8z`, t.roof);
    add(`M${x + 18} ${y}L${x + 20} ${y - 66}h20L${x + 42} ${y}z`, brick);
    add(`M${x + 19} ${y - 66}h22v-3h-22zM${x + 22} ${y - 69}v-9h2v9zM${x + 29} ${y - 69}v-9h2v9zM${x + 36} ${y - 69}v-9h2v9z`, brick);
    add(`M${x + 20} ${y - 78}h20l-4-6h-12zM${x + 29.2} ${y - 84}h1.6v-9h-1.6z`, night ? "#3f7f7d" : "#5f9c8a");
    add(`M${x + 25} ${y - 92}l1.5 4h7l1.5-4l-3 2l-2-3l-2 3z`, "#f2c14e");
    for (let i = 0; i < 12; i++) lights[i % 3].push(`M${x - 70 + i * 7} ${y - 18}h2.4v8h-2.4z`);
    lights[0].push(`M${x + 29} ${y - 56}h2v6h-2zM${x + 29} ${y - 42}h2v6h-2z`);
  }
  spire(486, 12, 42, 46); // Riddarholmen
  spire(566, 15, 46, 15, t.city[2]); // Storkyrkan
  spire(634, 11, 44, 42, t.city[0], night ? "#24505a" : "#5f9c8a"); // Tyska kyrkan

  // Västerbron
  {
    const x = 764;
    const steel = night ? "#1b3850" : "#8fa3b4";
    shapes.push(
      `<path d="M${x} ${y - 16}H${x + 134}M${x + 12} ${y - 2}Q${x + 67} ${y - 38} ${x + 122} ${y - 2}${Array.from({ length: 9 }, (_, i) => `M${x + 22 + i * 11.3} ${y - 16}v${i > 2 && i < 6 ? -4 : 8}`).join("")}" fill="none" stroke="${steel}" stroke-width="2"/>`,
    );
    for (let i = 0; i < 9; i++) lights[1].push(`M${x + 8 + i * 15} ${y - 19}h2v2h-2z`);
  }

  // Katarina church, the arena globe and the Kaknäs tower
  add(`M986 ${y}v-36h30v36z`, t.city[2]);
  add(`M984 ${y - 36}q17-26 34 0zM999 ${y - 48}h4v-13h-4z`, night ? "#24505a" : "#5f9c8a");
  shapes.push(`<circle cx="1236" cy="${y - 22}" r="33" fill="${night ? "#2a4b66" : "#e9eef2"}"/>`);
  shapes.push(
    `<path d="M1204 ${y - 30}q32 12 64 0M1207 ${y - 42}q29 10 58 0M1236 ${y - 55}v56M1222 ${y - 52}q-10 26 0 52M1250 ${y - 52}q10 26 0 52" fill="none" stroke="${night ? "#476c88" : "#c2ced8"}" stroke-width="1"/>`,
  );
  add(`M1528 ${y}l2-76h12l2 76zM1521 ${y - 76}h30v-13h-30zM1525 ${y - 89}h22v-5h-22zM1535 ${y - 94}h2v-24h-2z`, t.city[0]);
  lights[2].push(...Array.from({ length: 6 }, (_, i) => `M${1523.5 + i * 4.6} ${y - 84}h2.4v3h-2.4z`));

  // Gröna Lund: the wheel that never stops
  {
    const [cx, cy] = [1664, y - 34];
    const spokes = Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return [r1(Math.cos(a) * 26), r1(Math.sin(a) * 26)];
    });
    shapes.push(
      `<path d="M${cx - 15} ${y}L${cx} ${cy}L${cx + 15} ${y}" fill="none" stroke="${t.roof}" stroke-width="2.4"/><g transform="translate(${cx} ${cy})"><g class="wheel"><circle r="26" fill="none" stroke="${night ? "#3f6c8a" : "#ffffff"}" stroke-width="1.6"/><path d="${spokes.map(([a, b]) => `M0 0L${a} ${b}`).join("")}" stroke="${night ? "#2c5069" : "#f3f6f8"}" stroke-width=".9"/>${spokes
        .map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="2.5" fill="${["#ff7d8d", "#ffd26e", "#7fe0c0"][i % 3]}"/>`)
        .join("")}</g></g>`,
    );
  }

  const glass = lights.map((l, i) => `<path class="win w${i}" d="${l.join("")}" fill="${t.cityLight}"/>`).join("");
  return scroll("city", width, 560, shapes.join("") + glass);
}

// ---------- the archipelago, closer and faster ----------

function islands(t, night) {
  const rnd = random(5);
  const width = 2400;
  const y = HORIZON + 10;
  const out = [];
  const island = (x, w, h, pines) => {
    const top = (u) => y - h * Math.sin(Math.PI * u) ** 0.7;
    const trees = [];
    for (let i = 0; i < pines; i++) {
      const u = 0.12 + (0.76 * (i + rnd() * 0.8)) / pines;
      const [px, py, s] = [x + w * u, top(u) + 3, 11 + rnd() * 15];
      trees.push(
        `<path fill="${t.pine[i % 2]}" d="M${r1(px)} ${r1(py - s)}l${r1(s * 0.2)} ${r1(s * 0.4)}h-${r1(s * 0.08)}l${r1(s * 0.18)} ${r1(s * 0.34)}h-${r1(s * 0.08)}l${r1(s * 0.16)} ${r1(s * 0.3)}h-${r1(s * 0.76)}l${r1(s * 0.16)}-${r1(s * 0.3)}h-${r1(s * 0.08)}l${r1(s * 0.18)}-${r1(s * 0.34)}h-${r1(s * 0.08)}z"/>`,
      );
    }
    const edge = Array.from({ length: 13 }, (_, i) => `${r1(x + (w * i) / 12)} ${r1(top(i / 12) + (i % 12 ? rnd() * 2 : 0))}`);
    out.push(trees.join(""), `<path fill="${t.rock}" d="M${edge.join("L")}V${y + 3}H${x}z"/>`);
    return top;
  };
  const cottage = (x, by, s) =>
    out.push(
      `<g transform="translate(${x} ${r1(by)}) scale(${s})"><path fill="${night ? "#5b2530" : "#b2382f"}" d="M-12 0v-11h24v11z"/><path fill="${night ? "#16222f" : "#5a4a48"}" d="M-14-10.500l6-7h16l6 7z"/><path fill="${night ? "#8894ab" : "#fff"}" d="M-12-11h1.300v11h-1.300zM10.700-11h1.300v11h-1.300z"/><path fill="${night ? "#ffcf87" : "#fff"}" d="M-7-8h4.500v4.500h-4.500zM2.500-8h4.500v4.500h-4.500z"/></g>`,
    );

  island(70, 190, 13, 11);
  cottage(232, y - 5, 0.9);
  island(700, 120, 9, 5);

  // the lighthouse
  const lx = 1068;
  island(980, 190, 15, 4);
  const lamp = y - 86;
  if (night)
    out.push(
      `<g transform="translate(${lx} ${lamp})"><g class="beam"><path d="M0 0L620-58V58z" fill="url(#beam)"/></g><g class="beam back"><path d="M0 0L620-46V46z" fill="url(#beam)"/></g></g>`,
    );
  out.push(
    `<path fill="${night ? "#c9d4e6" : "#fff"}" d="M${lx - 9} ${y - 11}L${lx - 6} ${y - 78}h12L${lx + 9} ${y - 11}z"/>`,
    `<path fill="${night ? "#b23a48" : "#d8404a"}" d="M${lx - 8.100} ${y - 31}l.9-17h14.400l.9 17zM${lx - 6.600} ${y - 63}l.6-15h12l.6 15z"/>`,
    `<path fill="#1c2738" d="M${lx - 9} ${y - 78}h18v-2.500h-18zM${lx - 6.500} ${y - 92}L${lx} ${y - 99}l6.500 7z"/>`,
    `<path fill="${night ? "#fff2c0" : "#ffe08a"}" d="M${lx - 5} ${y - 80.500}h10v-11.500h-10z"/>`,
  );
  if (night) out.push(`<circle class="flash" cx="${lx}" cy="${lamp}" r="46" fill="url(#lamp)"/>`);

  island(1290, 90, 7, 4);
  island(1560, 260, 15, 15);
  cottage(1640, y - 11, 1);
  cottage(1676, y - 12, 0.8);
  island(2050, 150, 10, 7);

  if (!night)
    for (const [x, s] of [[470, 1], [560, 0.7], [1440, 0.9], [1930, 1.05]])
      out.push(
        `<g transform="translate(${x} ${y + 7}) scale(${s})"><path fill="#fff" d="M1-4V-44C12-30 18-16 19-4zM-2-4V-38C-10-26-13-14-13-4z"/><path fill="#244a73" d="M-17-3H22L16 4H-12z"/></g>`,
      );
  return scroll("isles", width, 260, out.join(""));
}

// ---------- water ----------

function wave(y, amplitude, length, fill, seconds, crest) {
  let d = `M0 ${y}`;
  for (let x = 0; x < W + length * 2; x += length)
    d += `q${length / 4}-${amplitude} ${length / 2} 0t${length / 2} 0`;
  const line = d;
  return `<g class="scroll" style="--w:-${length}px;animation-duration:${seconds}s"><path d="${d}V${H + 10}H0z" fill="${fill}"/><path d="${line}" fill="none" stroke="${crest}" stroke-opacity=".22" stroke-width="1.400"/></g>`;
}

function glints(color, count, seed, from, to, opacity) {
  const rnd = random(seed);
  const groups = [[], [], []];
  for (let i = 0; i < count; i++) {
    const v = rnd();
    const w = 5 + v * 26;
    groups[i % 3].push(`M${r1(rnd() * W)} ${r1(from + v * (to - from))}h${r1(w)}`);
  }
  return groups
    .map((g, i) => `<path class="gl g${i}" d="${g.join("")}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.300" stroke-linecap="round" fill="none"/>`)
    .join("");
}

// ---------- cargo ----------

function stacks(days) {
  const weeks = [];
  for (const day of days) {
    const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    if (!weeks.length || weekday === 0) weeks.push([]);
    weeks.at(-1)[weekday] = day;
  }
  return weeks.slice(-COLS);
}

const slot = (col, row) => [CARGO.x + col * CARGO.px, DECK - (row + 1) * CARGO.py];

function container(x, y, color, night) {
  const { w, h } = CARGO;
  const ribs = [3.6, 6.9, 10.2, 13.4].map((v) => `M${r1(x + v)} ${r1(y + 2.6)}v${h - 5.2}`).join("");
  return [
    `<path fill="${color}" d="M${r1(x)} ${r1(y)}h${w}v${h}h-${w}z"/>`,
    `<path d="${ribs}" stroke="#000" stroke-opacity="${night ? 0.2 : 0.13}" stroke-width="1.100"/>`,
    `<path fill="#fff" fill-opacity=".28" d="M${r1(x)} ${r1(y)}h${w}v1.500h-${w}z"/>`,
    `<path fill="#000" fill-opacity=".24" d="M${r1(x)} ${r1(y + h - 1.6)}h${w}v1.600h-${w}z"/>`,
  ].join("");
}

// the swell starts once the last container is down, and rolls from stern to bow
const swellDelay = (col) => (1 + col * 0.06).toFixed(2);

const openColor = (night) => (night ? "#0a1226" : "#dfe8f1");

function emptyFrame(x, y, night) {
  const { w, h } = CARGO;
  return `<path fill="${openColor(night)}" stroke="${night ? "#3c4c78" : "#9fb2c8"}" stroke-width="1" d="M${r1(x + 0.5)} ${r1(y + 0.5)}h${w - 1}v${h - 1}h-${w - 1}zM${r1(x + 1)} ${r1(y + 1)}l${w - 2} ${h - 2}M${r1(x + w - 1)} ${r1(y + 1)}l-${w - 2} ${h - 2}"/>`;
}

function cargo(weeks, colorOf, heat, t, night) {
  const { w, h, dx, dy, px } = CARGO;
  const heights = weeks.map((week) => week.length);
  const columns = weeks.map((week, col) => {
    const parts = [];
    const halos = [];
    for (let row = 0; row < week.length; row++) {
      const day = week[row];
      if (!day) continue;
      const [x, y] = slot(col, row);
      if (day.last) continue; // the helicopter brings this one
      const color = day.count ? colorOf(day.count) : null;
      const open = color ?? openColor(night);
      if ((heights[col + 1] ?? 0) <= row || weeks[col + 1]?.[row]?.last)
        parts.push(`<path fill="${mix(open, "#000000", 0.42)}" d="M${r1(x + w)} ${r1(y)}l${dx} ${dy}v${h}l-${dx} ${-dy}z"/>`);
      if (row === week.length - 1 || week[row + 1]?.last)
        parts.push(`<path fill="${mix(open, "#ffffff", 0.3)}" d="M${r1(x)} ${r1(y)}l${dx} ${dy}h${w}l-${dx} ${-dy}z"/>`);
      if (color) {
        parts.push(container(x, y, color, night));
        if (night && heat(day.count) > 0.62)
          halos.push(`<circle cx="${r1(x + w / 2)}" cy="${r1(y + h / 2)}" r="${r1(18 + 26 * heat(day.count))}" fill="url(#hot)"/>`);
      } else {
        // a day off is an empty frame, so the stack above it still stands
        parts.push(emptyFrame(x, y, night));
      }
    }
    const rows = week.findLastIndex((d) => d && !d.last) + 1;
    const [bx, by] = slot(col, rows - 1);
    const backing = rows ? `<path fill="${night ? "#0a1024" : "#a8743f"}" d="M${r1(bx)} ${r1(by + 1)}h${px}V${DECK}h-${px}z"/>` : "";
    return { body: backing + parts.join(""), halos: halos.join(""), col };
  });
  const delay = (col) => `style="animation-delay:${(0.25 + col * 0.055).toFixed(2)}s,${swellDelay(col)}s"`;
  return (
    columns.map((c) => `<g class="col" ${delay(c.col)}>${c.body}</g>`).join("") +
    `<g class="halos">${columns.map((c) => c.halos).join("")}</g>`
  );
}

function reflections(weeks, colorOf, night) {
  const rnd = random(99);
  const bands = [[], [], []];
  weeks.forEach((week, col) => {
    const counts = week.filter(Boolean).map((d) => d.count);
    const mean = counts.reduce((a, b) => a + b, 0) / Math.max(1, counts.length);
    const color = mean ? colorOf(mean) : night ? "#0a1226" : "#dfe8f1";
    const [x] = slot(col, 0);
    bands.forEach((band, b) => {
      let d = "";
      for (let i = 0; i < 3; i++) {
        const y = 534 + b * 15 + i * 5 + rnd() * 2;
        const width = (CARGO.w - 2) * (1 - b * 0.18) * (0.5 + rnd() * 0.65);
        d += `M${r1(x + CARGO.w / 2 - width / 2 + (rnd() - 0.5) * 9)} ${r1(y)}h${r1(width)}`;
      }
      band.push(`<path d="${d}" stroke="${color}"/>`);
    });
  });
  const strength = night ? [0.62, 0.4, 0.2] : [0.5, 0.3, 0.14];
  return bands
    .map((b, i) => `<g class="ref f${i}" fill="none" stroke-width="2.600" stroke-linecap="round" opacity="${strength[i]}">${b.join("")}</g>`)
    .join("");
}

// ---------- the ship ----------

function flag() {
  const slices = Array.from({ length: 8 }, (_, i) => {
    const x = -4.5 * (i + 1);
    const cross = i === 2;
    return `<g class="cloth" style="animation-delay:${(-i * 0.16).toFixed(2)}s;--a:${(0.5 + i * 0.42).toFixed(2)}px"><path fill="#1f6fc2" d="M${x} 0h4.800v20h-4.800z"/><path fill="#ffce3a" d="${cross ? `M${x} 0h4.800v20h-4.800z` : `M${x} 7.800h4.800v4.400h-4.800z`}"/></g>`;
  });
  return `<path d="M44 392v56" stroke="#9fb0cc" stroke-width="2.200"/><g transform="translate(43 394)">${slices.join("")}</g>`;
}

function ship(t, night, weeks) {
  const hull =
    "M38 444H190L198 453H1142L1158 443L1252 431C1240 462 1216 490 1204 520L1200 540H78C56 524 42 500 38 470Z";
  const rnd = random(3);
  const windows = (x0, x1, y, step = 9.5, w = 5.5, h = 5.5) => {
    let out = "";
    for (let x = x0; x <= x1; x += step)
      out += `<path fill="${rnd() < 0.72 ? t.glassOn : t.glassOff}" d="M${r1(x)} ${y}h${w}v${h}h-${w}z"/>`;
    return out;
  };

  const house = [
    // funnel
    `<path fill="${night ? "#2e3f78" : "#2b4a86"}" d="M50 446V318L54 306H86L90 318V446z"/><path fill="${t.boot}" d="M50.700 316L54 306H86L89.300 316z"/>`,
    logo("symbol", 57.5, 326, 28, "#fff"),
    // accommodation block
    `<path fill="${t.house}" d="M84 446V346H172V446z"/><path fill="${t.houseShade}" d="M172 346l8-5v105h-8z"/>`,
    `<path fill="${t.house}" d="M92 346V312H164V346z"/><path fill="${t.houseShade}" d="M164 312l7-4v38h-7z"/>`,
    `<path fill="${t.houseShade}" d="M84 346h88v2.500h-88zM84 371h88v1.500h-88zM84 396h88v1.500h-88zM84 421h88v1.500h-88z"/>`,
    windows(91, 163, 356),
    windows(91, 163, 380),
    windows(91, 163, 405),
    windows(91, 163, 429),
    windows(98, 156, 325),
    // wheelhouse and wings
    `<path fill="${t.house}" d="M74 312V290H186V312z"/><path fill="${t.houseShade}" d="M74 308h112v4h-112zM186 290l5-3v22l-5 3z"/>`,
    `<path fill="${night ? "#ffe3a6" : "#3f6f9e"}" d="M80 294.500h100v8.500h-100z"/><path stroke="${t.house}" stroke-width="2" d="M92 294v9M104 294v9M116 294v9M128 294v9M140 294v9M152 294v9M164 294v9"/>`,
    // mast, radar, lights
    `<path d="M128 290V250M118 270H138M128 262H138" stroke="${t.houseShade}" stroke-width="2.400" fill="none"/>`,
    `<g transform="translate(128 260)"><path class="radar" fill="${t.house}" d="M-17-2.500h34v4h-34z"/></g>`,
    `<circle class="blink" cx="128" cy="248" r="2.600" fill="#ff5a5a"/>`,
  ].join("");

  const months = [];
  let previous = -1;
  weeks.forEach((week, col) => {
    const first = week.find((d) => d && d.date.endsWith("-01"));
    if (!first) return;
    const month = Number(first.date.slice(5, 7)) - 1;
    if (month === previous || col > COLS - 2) return;
    previous = month;
    const x = CARGO.x + col * CARGO.px;
    months.push(
      `<path d="M${r1(x + 1)} 456v10" stroke="${t.hullText}" stroke-opacity=".6" stroke-width="1.200"/>`,
      text("text", MONTHS[month], 12.5, x + 5, 467, { fill: t.hullText }),
    );
  });

  const wordmark = 27;
  const ratio = LOGO.wordmark.w / LOGO.wordmark.h;
  const symbol = 30;
  const total = symbol * 0.88 + 14 + wordmark * ratio;
  const lx = 666 - total / 2;

  return {
    back: `<g class="smoke">${[0, 1, 2, 3, 4].map((i) => `<circle cx="70" cy="300" r="15" fill="url(#puff)" style="animation-delay:-${(i * 1.7).toFixed(1)}s"/>`).join("")}</g>`,
    front: [
      flag(),
      `<path d="${hull}" fill="url(#hull)"/>`,
      `<g clip-path="url(#hullClip)"><path fill="${t.boot}" d="M30 509H1260V545H30z"/><path fill="#fff" fill-opacity=".75" d="M30 506.500H1260V509H30z"/><path fill="#000" fill-opacity=".16" d="M1142 430C1180 470 1188 500 1190 545H1270V420z"/></g>`,
      `<path d="M38 444H190L198 453H1142L1158 443L1252 431" fill="none" stroke="${t.hullEdge}" stroke-width="2.200"/>`,
      `<path d="M1160 441V434M1176 439V431M1192 437V429M1208 435V427M1224 433V425M1240 431V423M1158 434L1242 423" stroke="${t.hullEdge}" stroke-width="1.300" fill="none"/>`,
      // fore mast and anchor
      `<path d="M1186 438V372M1178 392H1194" stroke="${t.houseShade}" stroke-width="2.600"/><circle class="blink b2" cx="1186" cy="370" r="3" fill="#fff6cf"/>`,
      `<g transform="translate(1196 470)" stroke="${t.livery}" stroke-width="2.400" fill="none" stroke-linecap="round"><circle cy="-8" r="2.600"/><path d="M0-5V10M-5-1H5M-8 4C-7 10-3 11 0 11C3 11 7 10 8 4"/></g>`,
      months.join(""),
      logo("symbol", lx, 473.5, symbol, t.livery),
      logo("wordmark", lx + symbol * 0.88 + 14, 475, wordmark, t.livery),
      text("hull", "MYOTHAS", 17, 1176, 493, { fill: t.livery, anchor: "end", spacing: 90 }),
      text("hull", "STOCKHOLM", 11.5, 66, 480, { fill: t.livery, spacing: 90, opacity: 0.85 }),
      house,
      `<path fill="${night ? "#0c1428" : "#16294f"}" d="M186 450H1146V455H186z"/>`,
    ].join(""),
    foam: [
      `<g fill="#fff"><path class="foam o3" opacity=".4" d="M0 523C26 520 58 521 88 527C60 533 28 534 0 533z"/><path class="foam o2" opacity=".38" d="M1040 530C1100 528 1150 522 1206 513L1216 531C1160 537 1090 536 1040 530z"/>`,
      `<path class="foam" opacity=".55" d="M1092 530C1140 527 1176 521 1202 511C1213 508 1220 513 1223 518C1228 524 1238 527 1254 529C1220 535 1140 536 1092 530z"/><path class="foam o2" opacity=".95" d="M1136 530C1150 529 1157 525 1163 526C1169 522 1176 522 1181 523C1185 517 1193 516 1197 518C1200 511 1209 510 1213 514C1219 514 1221 519 1221 522C1228 522 1231 526 1238 528C1242 528 1247 529 1250 530C1212 534 1172 534 1136 530z"/>`,
      `${[[1212, 503, 2.2, 0], [1221, 500, 1.6, 0.5], [1229, 508, 2, 0.9], [1204, 499, 1.5, 1.3], [1236, 515, 1.6, 1.7]].map(([x, y, r, d]) => `<circle class="spray" cx="${x}" cy="${y}" r="${r}" style="animation-delay:-${d}s"/>`).join("")}</g>`,
    ].join(""),
  };
}

// ---------- the helicopter that brings today ----------

const CABLE = 64;

function helicopter(load, night, slotAt, swell) {
  const color = load ?? openColor(night);
  const [x, y] = slotAt;
  const hold = 148;
  const drop = r1(y - CABLE - hold);
  const cx = x + CARGO.w / 2;
  const box = (px, py) => {
    const { w, h, dx, dy } = CARGO;
    return `<path fill="${mix(color, "#000000", 0.42)}" d="M${r1(px + w)} ${r1(py)}l${dx} ${dy}v${h}l-${dx} ${-dy}z"/><path fill="${mix(color, "#ffffff", 0.3)}" d="M${r1(px)} ${r1(py)}l${dx} ${dy}h${w}l-${dx} ${-dy}z"/>${load ? container(px, py, color, night) : emptyFrame(px, py, night)}`;
  };
  const body = night ? "#e8edf7" : "#ffffff";
  const aircraft = [
    `<path d="M0 12V${CABLE - 6}" stroke="${night ? "#a9b8d3" : "#47607f"}" stroke-width="1.300"/><path d="M-6 ${CABLE}L0 ${CABLE - 7}L6 ${CABLE}" stroke="${night ? "#a9b8d3" : "#47607f"}" stroke-width="1.300" fill="none"/>`,
    `<g class="sling">${box(-CARGO.w / 2, CABLE)}</g>`,
    `<path fill="${body}" d="M-38 3C-38-10-22-17-2-17L16-15L66-11V-6L24 6C14 13-2 15-14 14C-28 13-38 11-38 3z"/>`,
    `<path fill="#e2483d" d="M-36 6C-20 9 10 9 30 2L24 6C14 13-2 15-14 14C-26 13-34 11-36 6zM60-11L70-27H77L72-5L60-6z"/>`,
    `<path fill="${night ? "#ffe3a6" : "#4b7cab"}" d="M-35-1C-32-9-22-13-12-13V-1zM-8-13H2V-4H-8zM6-12.500H14V-5H6z"/>`,
    `<path d="M-22 14L-25 20M4 14L7 20M-33 20H16" stroke="${night ? "#8fa0c0" : "#47607f"}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    `<path d="M-2-17V-24" stroke="#7f8fae" stroke-width="3"/><ellipse cx="-2" cy="-25" rx="62" ry="3.600" fill="${night ? "#c9d8f5" : "#47607f"}" opacity=".18"/><g transform="translate(-2 -25)"><path class="rotor" d="M-62-1.200h124v2.400h-124z" fill="${night ? "#dbe6fb" : "#2f4561"}"/></g>`,
    `<g transform="translate(74 -18)"><path class="tail" d="M-1.200-11h2.400v22h-2.400z" fill="${night ? "#dbe6fb" : "#2f4561"}"/></g>`,
    `<circle class="blink b3" cx="-4" cy="16" r="2.600" fill="#ff4d4d"/>`,
  ].join("");
  return {
    placed: `<g class="placed" style="animation-delay:0s,${swell}s">${box(x, y)}</g>`,
    css: `@keyframes fly{0%,30%{transform:translate(330px,-60px)}52%{transform:translate(0,${r1(drop * 0.35)}px)}64%,69%{transform:translate(0,${drop}px)}100%{transform:none}}`,
    body: `<g transform="translate(${r1(cx)} ${hold})"><g class="fly"><g class="hover">${aircraft}</g></g></g>`,
  };
}

// ---------- the old snake, now at sea ----------

function serpent() {
  const parts = [];
  for (let i = 9; i >= 1; i--) {
    const size = r1(23 - i * 1.15);
    parts.push(
      `<g class="hump" style="--up:${i < 3 ? -18 + i * 2 : -13}px;--down:${[0, 2, 11][i] ?? 21}px;animation-delay:${(-3 + i * 0.27).toFixed(2)}s"><rect x="${r1(-i * 21 - size / 2)}" y="${r1(-size / 2)}" width="${size}" height="${size}" rx="6" fill="${mix("#a78bfa", "#6d4fd0", i / 10)}"/></g>`,
    );
  }
  parts.push(
    `<g class="hump head" style="animation-delay:-3s"><path class="tongue" d="M14 4h10l5-3M24 4l5 3" stroke="#ff6b8a" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="-15" y="-15" width="31" height="28" rx="9" fill="#b79cff"/><circle cx="6" cy="-4" r="4.600" fill="#fff"/><circle cx="7.600" cy="-4" r="2.300" fill="#1b1036"/></g>`,
  );
  return `<g class="serpent"><g transform="translate(0 586)">${parts.join("")}</g></g>`;
}

// ---------- put it together ----------

const STYLE = `
@keyframes scroll{to{transform:translateX(var(--w))}}
@keyframes twinkle{50%{opacity:.25}}
@keyframes shimmer{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes drift{0%,100%{transform:translateX(-22px) skewX(-3deg)}50%{transform:translateX(26px) skewX(4deg)}}
@keyframes load{0%{transform:translateY(-330px);opacity:0}25%{opacity:1}72%{transform:translateY(0)}84%{transform:translateY(-5px)}100%{transform:none}}
@keyframes show{from{opacity:0}}
@keyframes place{0%,66.4%{opacity:0}66.5%,100%{opacity:1}}
@keyframes sling{0%,66.4%{opacity:1}66.5%,100%{opacity:0}}
@keyframes bob{0%,100%{transform:none}25%{transform:translateY(2.500px) rotate(.16deg)}75%{transform:translateY(-3px) rotate(-.2deg)}}
@keyframes hover{0%,100%{transform:none}30%{transform:translate(-4px,3px) rotate(-1.200deg)}70%{transform:translate(3px,-4px) rotate(1deg)}}
@keyframes flat{to{transform:scaleX(.12)}}
@keyframes thin{to{transform:scaleY(.15)}}
@keyframes blink{0%,45%{opacity:1}50%,95%{opacity:.1}}
@keyframes cloth{0%,100%{transform:translateY(calc(var(--a)*-1))}50%{transform:translateY(var(--a))}}
@keyframes puff{0%{transform:none;opacity:0}12%{opacity:.5}100%{transform:translate(-95px,-74px) scale(2.900);opacity:0}}
@keyframes sweep{0%{transform:scaleX(1);opacity:.85}25%{transform:scaleX(0);opacity:1}50%{transform:scaleX(-1);opacity:.85}75%{transform:scaleX(0);opacity:.35}100%{transform:scaleX(1);opacity:.85}}
@keyframes flash{0%,14%,36%,100%{opacity:.35;transform:scale(.55)}25%{opacity:1;transform:scale(1.500)}}
@keyframes shift{0%,100%{transform:translateX(-4px)}50%{transform:translateX(5px)}}
@keyframes foam{0%,100%{transform:none}50%{transform:scale(1.060,1.350)}}
@keyframes spray{0%{transform:translate(-8px,14px);opacity:0}30%{opacity:.9}100%{transform:translate(9px,8px);opacity:0}}
@keyframes swell{0%,90%,100%{transform:none}95%{transform:scaleY(1.075)}}
@keyframes shoot{0%,91%{transform:translate(620px,20px);opacity:0}92%{opacity:1}96%,100%{transform:translate(200px,139px);opacity:0}}
@keyframes swim{0%{transform:translateX(-60px)}48%,100%{transform:translateX(1560px)}}
@keyframes hump{0%,100%{transform:translateY(var(--up))}50%{transform:translateY(var(--down))}}
@keyframes nod{0%,100%{transform:translateY(-21px) rotate(-7deg)}50%{transform:translateY(-7px) rotate(5deg)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes cloud{0%,100%{transform:translateX(50px)}50%{transform:translateX(-90px)}}
@keyframes glide{0%,100%{transform:none}50%{transform:translate(46px,-16px)}}
@keyframes flap{to{transform:scaleY(.25)}}
.scroll{animation:scroll linear infinite}
.tw{animation:twinkle 5s ease-in-out infinite}.t1{animation-delay:-1.700s;animation-duration:7s}.t2{animation-delay:-3s;animation-duration:3.700s}
.aurora{animation:drift 24s ease-in-out infinite;transform-origin:640px 220px}.a1{animation-duration:31s;animation-delay:-9s}.a2{animation-duration:38s;animation-delay:-20s}
.ray{animation:shimmer 7s ease-in-out infinite}.r1{animation-delay:-2.100s;animation-duration:9s}.r2{animation-delay:-4s;animation-duration:6s}.r3{animation-delay:-5.300s;animation-duration:11s}
.col{animation:load .95s cubic-bezier(.3,.05,.45,1) backwards,swell 16s ease-in-out infinite}
.col,.placed{transform-origin:0 453px}
.halos{animation:show 1.400s 3.700s ease-out backwards}
.ship{animation:bob 9s 13s ease-in-out infinite;transform-origin:640px 520px}
.fly{animation:fly 13s ease-in-out backwards}
.sling{opacity:0;animation:sling 13s linear}
.placed{animation:place 13s linear,swell 16s ease-in-out infinite}
.hover{animation:hover 5.500s 13s ease-in-out infinite}
.rotor{animation:flat .11s linear infinite alternate}.radar{animation:flat 1.300s ease-in-out infinite alternate}.tail{animation:thin .09s linear infinite alternate}
.blink{animation:blink 1.600s linear infinite}.b2{animation-duration:3.200s}.b3{animation-duration:1.100s}
.cloth{animation:cloth 1.300s ease-in-out infinite}
.smoke circle{animation:puff 8.500s linear infinite;transform-origin:70px 300px;opacity:0}
.beam{animation:sweep 9s ease-in-out infinite}.back{animation-delay:-4.500s}.flash{animation:flash 9s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.win{animation:shimmer 13s ease-in-out infinite}.w1{animation-duration:19s;animation-delay:-6s}.w2{animation-duration:16s;animation-delay:-11s}
.ref{animation:shift 3.600s ease-in-out infinite,show 2.600s 1.800s ease-in backwards}.f1{animation-delay:-1.300s,2s;animation-duration:4.400s,2.600s}.f2{animation-delay:-2.600s,2.200s;animation-duration:5.200s,2.600s}
.gl{animation:twinkle 3.400s ease-in-out infinite}.g1{animation-delay:-1.100s}.g2{animation-delay:-2.300s}
.foam{animation:foam 2.300s ease-in-out infinite;transform-box:fill-box;transform-origin:center bottom}.o2{animation-delay:-.8s}.o3{animation-delay:-1.500s}
.spray{opacity:0;animation:spray 2.100s ease-out infinite}
.shoot{opacity:0;animation:shoot 19s 6s linear infinite}
.serpent{transform:translateX(-60px);animation:swim 42s 14s linear infinite}
.hump{animation:hump 2s ease-in-out infinite}.head{animation-name:nod}.tongue{animation:blink 1.300s linear infinite}
.wheel{animation:spin 50s linear infinite}
.cloud{animation:cloud ease-in-out infinite}.gull{animation:glide 15s ease-in-out infinite}.flap{animation:flap .55s ease-in-out infinite alternate}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;

// A browser does not always tell a picture that the reader asked for less
// motion, so the README picks the still version itself.
const STILL = "*{animation:none!important}.serpent{transform:translateX(640px)}";

export function renderVoyage(input, themeName, { still = false } = {}) {
  const t = THEMES[themeName];
  const night = themeName === "dark";
  const days = input.map((day) => ({ ...day }));
  days.at(-1).last = true;
  const weeks = stacks(days);
  const shown = weeks.flat().filter(Boolean);
  const total = shown.reduce((sum, day) => sum + day.count, 0);
  const best = shown.reduce((a, b) => (b.count > a.count ? b : a));

  const heat = (count) => (count / Math.max(1, best.count)) ** 0.5;
  const colorOf = (count) => ramp(t.ramp, heat(count));

  const today = days.at(-1);
  const todaySlot = slot(weeks.length - 1, weeks.at(-1).length - 1);
  const todayColor = today.count ? colorOf(today.count) : null; // nothing yet: an empty frame
  const heli = helicopter(todayColor, night, todaySlot, swellDelay(weeks.length - 1));
  const vessel = ship(t, night, weeks);

  const number = total.toLocaleString("en-US");
  const bestLabel = `${best.count.toLocaleString("en-US")} on ${Number(best.date.slice(8))} ${MONTHS[Number(best.date.slice(5, 7)) - 1]}`;
  const numberWidth = measure("display", number, 34);
  const heaviest = `heaviest day: ${bestLabel}`;
  const legendX = W - 56 - measure("text", heaviest, 18) - 12 - 7 * 15;
  const legend = Array.from({ length: 7 }, (_, i) => {
    const x = r1(legendX + i * 15);
    return `<path fill="${ramp(t.ramp, i / 6)}" d="M${x} 606h13.500v12h-13.500z"/>`;
  }).join("");
  const caption = night ? t.sub : "#ffffff";

  const defs = [
    gradient("sky", t.sky.map((c, i) => [i / (t.sky.length - 1), c])),
    gradient("sea", t.water.map((c, i) => [i / (t.water.length - 1), c])),
    gradient("hull", t.hull.map((c, i) => [i, c])),
    `<clipPath id="hullClip"><path d="M38 444H190L198 453H1142L1158 443L1252 431C1240 462 1216 490 1204 520L1200 540H78C56 524 42 500 38 470Z"/></clipPath>`,
    `<clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath>`,
    glow("puff", night ? "#9db0cf" : "#ffffff", 0.7),
    night
      ? [
          glow("green", "#4dffb4", 0.75, ' fx=".5" fy=".86"'),
          glow("teal", "#35d6d0", 0.65, ' fx=".5" fy=".86"'),
          glow("violet", "#9a6bff", 0.6, ' fx=".5" fy=".8"'),
          glow("hot", "#ffb25e", 0.2),
          glow("lamp", "#fff0bd", 0.95),
          gradient("beam", [[0, "#fff1c2", 0.62], [0.35, "#ffeebb", 0.2], [1, "#ffeebb", 0]], 'x1="0" y1="0" x2="1" y2="0"'),
          gradient("trail", [[0, "#ffffff", 0], [1, "#ffffff"]], 'gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="-120" y2="34"'),
        ].join("")
      : glow("sun", "#fff3b8", 0.95),
  ].join("");

  const label = `Mattias Åsell. Building Ankra in Stockholm. ${number} contributions drawn as containers on a ship, one per day.`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}">`,
    `<title>${label}</title><style>${STYLE.replace(/\n/g, "")}${heli.css}${still ? STILL : ""}</style><defs>${defs}</defs>`,
    `<g clip-path="url(#frame)">`,
    `<path fill="url(#sky)" d="M0 0H${W}V${HORIZON + 4}H0z"/>`,
    night ? nightSky() : daySky(),
    city(t, night),
    `<path fill="url(#sea)" d="M0 ${HORIZON}H${W}V${H}H0z"/>`,
    glints(t.crest, 60, 17, HORIZON + 6, 420, night ? 0.28 : 0.5),
    islands(t, night),
    `<g class="ship">${vessel.back}${vessel.front}${cargo(weeks, colorOf, heat, t, night)}${heli.placed}</g>`,
    wave(WATERLINE + 4, 7, 160, t.waves[0], 7, t.crest),
    vessel.foam,
    reflections(weeks, colorOf, night),
    wave(566, 9, 220, t.waves[1], 8, t.crest).replace('<path d=', '<path fill-opacity=".72" d='),
    serpent(),
    wave(594, 9, 290, t.waves[2], 9, t.crest),
    heli.body,
    text("display", "Mattias Åsell", 76, 54, 116, { fill: t.title, spacing: -12 }),
    text("text", "Building Ankra in Stockholm", 29, 57, 158, { fill: t.sub }),
    text("text", "You build it, Ankra keeps it running.", 23, 57, 191, { fill: night ? t.muted : t.sub }),
    text("display", number, 34, 56, 623, { fill: night ? "#ffffff" : "#ffffff" }),
    text("text", "contributions on board, one container per day", 21, 56 + numberWidth + 12, 622, { fill: caption }),
    legend,
    text("text", heaviest, 18, W - 56, 619, { fill: caption, anchor: "end" }),
    `</g></svg>`,
  ].join("");
}
