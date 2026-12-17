import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const README_PATH = path.join(ROOT, "README.md");

const FONT_REGULAR_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-400-normal.woff2"
);
const FONT_BOLD_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-700-normal.woff2"
);

// Build lookup map of simple-icons by slug
const SIMPLE_ICONS_BY_SLUG = new Map();
for (const icon of Object.values(simpleIcons)) {
  if (icon && typeof icon === "object" && icon.slug && icon.path) {
    SIMPLE_ICONS_BY_SLUG.set(icon.slug, icon);
  }
}

// Clean fallback line/vector icons (24x24 viewBox) for icons not in simple-icons
const CUSTOM_ICONS = {
  openai: {
    hex: "10A37F",
    svg: `<g fill="none" stroke="CURRENT" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="12,2.8 19.8,7.3 19.8,16.7 12,21.2 4.2,16.7 4.2,7.3"/>
      <polygon points="12,7.2 16.1,9.6 16.1,14.4 12,16.8 7.9,14.4 7.9,9.6"/>
      <line x1="12" y1="2.8" x2="12" y2="7.2"/>
      <line x1="19.8" y1="7.3" x2="16.1" y2="9.6"/>
      <line x1="19.8" y1="16.7" x2="16.1" y2="14.4"/>
      <line x1="12" y1="21.2" x2="12" y2="16.8"/>
      <line x1="4.2" y1="16.7" x2="7.9" y2="14.4"/>
      <line x1="4.2" y1="7.3" x2="7.9" y2="9.6"/>
    </g>`,
  },
  linkedin: {
    hex: "0A66C2",
    svg: `<g fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3.5"/>
      <line x1="8" y1="10.5" x2="8" y2="16.5"/>
      <circle cx="8" cy="7.5" r="0.9" fill="CURRENT" stroke="none"/>
      <path d="M12 16.5v-6m0 2c0-1.6 1.2-2.5 2.5-2.5s2.2.9 2.2 2.6v3.9"/>
    </g>`,
  },
  mail: {
    hex: "E1141A",
    svg: `<g fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/>
      <path d="M3.5 6.5L12 13l8.5-6.5"/>
    </g>`,
  },
  default: {
    hex: "E1141A",
    svg: `<g fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3.5" y="3.5" width="17" height="17" rx="3"/>
      <path d="M9.5 9l-3 3 3 3M14.5 9l3 3-3 3"/>
    </g>`,
  },
};

// 5x7 Pixel Font Bitmaps
const PIXEL_FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  0: ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  6: ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

function escXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFromString(str) {
  const hash = crypto.createHash("sha256").update(str).digest();
  return hash.readUInt32BE(0);
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function hexLuminance(hex) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hex1, hex2) {
  const l1 = hexLuminance(hex1);
  const l2 = hexLuminance(hex2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function pickIconColor(brandHex, palette) {
  const candidate = brandHex ? `#${brandHex.replace("#", "")}` : palette.text;
  if (contrastRatio(candidate, palette.cardInner) >= 3.0) {
    return candidate;
  }
  return palette.text;
}

function renderIconMarkup(slug, size, palette) {
  const si = SIMPLE_ICONS_BY_SLUG.get(slug);
  if (si) {
    const color = pickIconColor(si.hex, palette);
    const scale = (size / 24).toFixed(4);
    return `<g transform="scale(${scale})"><path d="${si.path}" fill="${color}"/></g>`;
  }
  const custom = CUSTOM_ICONS[slug] ?? CUSTOM_ICONS.default;
  const color = pickIconColor(custom.hex, palette);
  const scale = (size / 24).toFixed(4);
  const body = custom.svg.replaceAll("CURRENT", color);
  return `<g transform="scale(${scale})">${body}</g>`;
}

function formatNumber(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return n.toLocaleString("en-US");
}

function formatShortDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${months[(m ?? 1) - 1]} ${d}, ${y}`;
}

function formatShortMonthDay(iso) {
  if (!iso) return "";
  const [, m, d] = iso.split("-").map(Number);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${months[(m ?? 1) - 1]} ${d}`;
}

function apportionTo100(items) {
  if (!items.length) return [];
  const total = items.reduce((s, x) => s + x.bytes, 0);
  if (total <= 0) return [];

  const exact = items.map((item) => ({
    ...item,
    raw: (item.bytes / total) * 100,
  }));
  const floored = exact.map((item) => ({
    ...item,
    pct: Math.floor(item.raw),
    rem: item.raw - Math.floor(item.raw),
  }));

  let used = floored.reduce((s, x) => s + x.pct, 0);
  const sortedByRem = [...floored].sort((a, b) => b.rem - a.rem);
  let idx = 0;
  while (used < 100 && sortedByRem.length > 0) {
    sortedByRem[idx % sortedByRem.length].pct += 1;
    used += 1;
    idx += 1;
  }

  return floored.filter((x) => x.pct > 0);
}

// Build deterministic sample data when profile/data/github.json is absent
function buildSampleGithubData(username) {
  const rand = mulberry32(seedFromString(`${username}-sample-v1`));
  const today = new Date("2026-12-17T00:00:00Z");
  const totalDays = 53 * 7;
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - (totalDays - 1));

  // Align start to Sunday so weeks are cleanly 7 days
  const dayOfWeek = start.getUTCDay();
  start.setUTCDate(start.getUTCDate() - dayOfWeek);

  const weeks = [];
  const flatDays = [];
  // Inject a clear sample longest streak (~21 days) around mid-year and a ~6 day current streak
  const longestStartIdx = 228;
  const longestLen = 21;
  const currentLen = 6;

  let cursor = new Date(start);
  let dayIdx = 0;
  while (cursor <= today) {
    const week = [];
    for (let d = 0; d < 7; d += 1) {
      if (cursor > today) break;
      const iso = cursor.toISOString().slice(0, 10);
      let count = 0;
      const r = rand();

      if (dayIdx >= longestStartIdx && dayIdx < longestStartIdx + longestLen) {
        count = 3 + Math.floor(rand() * 9);
      } else if (dayIdx >= totalDays - currentLen - 2) {
        count = 2 + Math.floor(rand() * 6);
      } else if (r > 0.42) {
        count = 1 + Math.floor(Math.pow(rand(), 2) * 11);
      }

      const level =
        count === 0
          ? 0
          : count <= 2
            ? 1
            : count <= 5
              ? 2
              : count <= 8
                ? 3
                : 4;
      const entry = { date: iso, count, level };
      week.push(entry);
      flatDays.push(entry);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      dayIdx += 1;
    }
    if (week.length) weeks.push(week);
  }

  // Compute exact streak from generated sample calendar
  let bestRun = [];
  let curRun = [];
  for (const day of flatDays) {
    if (day.count > 0) {
      curRun.push(day.date);
      if (curRun.length > bestRun.length) bestRun = [...curRun];
    } else {
      curRun = [];
    }
  }
  const currentDates = [];
  for (let i = flatDays.length - 1; i >= 0; i -= 1) {
    if (flatDays[i].count > 0) currentDates.unshift(flatDays[i].date);
    else break;
  }

  const totalContributions = flatDays.reduce((s, d) => s + d.count, 0);

  return {
    isSample: true,
    username,
    stats: {
      commits: 642,
      prs: 28,
      issues: 19,
      stars: 47,
      repos: 14,
      followers: 24,
    },
    languages: [
      { name: "Python", bytes: 420000 },
      { name: "C++", bytes: 270000 },
      { name: "JavaScript", bytes: 160000 },
      { name: "TypeScript", bytes: 90000 },
      { name: "Lua", bytes: 60000 },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
    streak: {
      total: totalContributions,
      rangeStart: flatDays[0]?.date ?? null,
      rangeEnd: flatDays[flatDays.length - 1]?.date ?? null,
      current: {
        count: currentDates.length,
        start: currentDates[0] ?? null,
        end: currentDates[currentDates.length - 1] ?? null,
      },
      longest: {
        count: bestRun.length,
        start: bestRun[0] ?? null,
        end: bestRun[bestRun.length - 1] ?? null,
        dates: bestRun,
      },
    },
  };
}

// Convert avatar image into a 40x40 matrix of { lum: 0..1, isBg: boolean }
async function processAvatarGrid(avatarConfig) {
  const imgPath = path.resolve(ROOT, avatarConfig.path);
  const gridSize = avatarConfig.gridSize ?? 40;
  const contrast = avatarConfig.contrast ?? 1.25;

  const meta = await sharp(imgPath).metadata();
  const crop = avatarConfig.crop ?? { left: 0, top: 0, width: 1, height: 1 };
  const extractLeft = Math.max(0, Math.round((meta.width ?? 100) * crop.left));
  const extractTop = Math.max(0, Math.round((meta.height ?? 100) * crop.top));
  const extractWidth = Math.max(
    1,
    Math.min((meta.width ?? 100) - extractLeft, Math.round((meta.width ?? 100) * crop.width))
  );
  const extractHeight = Math.max(
    1,
    Math.min((meta.height ?? 100) - extractTop, Math.round((meta.height ?? 100) * crop.height))
  );

  const { data } = await sharp(imgPath)
    .extract({
      left: extractLeft,
      top: extractTop,
      width: extractWidth,
      height: extractHeight,
    })
    .resize(gridSize, gridSize, { fit: "cover", position: "attention" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rawValues = Array.from(data, (v) => v / 255);

  // Detect plain uniform light background (e.g. studio portrait) via border statistics
  const borderVals = [];
  for (let i = 0; i < gridSize; i += 1) {
    borderVals.push(rawValues[i]); // top
    borderVals.push(rawValues[(gridSize - 1) * gridSize + i]); // bottom
    borderVals.push(rawValues[i * gridSize]); // left
    borderVals.push(rawValues[i * gridSize + (gridSize - 1)]); // right
  }
  const borderMean =
    borderVals.reduce((s, v) => s + v, 0) / borderVals.length;
  const borderVar =
    borderVals.reduce((s, v) => s + (v - borderMean) ** 2, 0) /
    borderVals.length;
  const hasPlainLightBg = borderMean > 0.84 && Math.sqrt(borderVar) < 0.08;

  // Flood-fill plain background from border if detected
  const isBg = new Array(gridSize * gridSize).fill(false);
  if (hasPlainLightBg) {
    const queue = [];
    const tol = 0.13;
    const tryPush = (x, y) => {
      const idx = y * gridSize + x;
      if (isBg[idx]) return;
      if (Math.abs(rawValues[idx] - borderMean) <= tol) {
        isBg[idx] = true;
        queue.push([x, y]);
      }
    };
    for (let i = 0; i < gridSize; i += 1) {
      tryPush(i, 0);
      tryPush(i, gridSize - 1);
      tryPush(0, i);
      tryPush(gridSize - 1, i);
    }
    while (queue.length) {
      const [x, y] = queue.shift();
      if (x > 0) tryPush(x - 1, y);
      if (x < gridSize - 1) tryPush(x + 1, y);
      if (y > 0) tryPush(x, y - 1);
      if (y < gridSize - 1) tryPush(x, y + 1);
    }
  }

  // Robust percentile stretch on foreground pixels
  const fgVals = rawValues
    .filter((_, idx) => !isBg[idx])
    .sort((a, b) => a - b);
  const pLo = fgVals[Math.floor(fgVals.length * 0.03)] ?? 0;
  const pHi = fgVals[Math.floor(fgVals.length * 0.97)] ?? 1;
  const span = Math.max(0.05, pHi - pLo);

  const cells = [];
  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      const idx = y * gridSize + x;
      let norm = (rawValues[idx] - pLo) / span;
      norm = Math.max(0, Math.min(1, norm));
      // Apply gentle S-curve / linear contrast around 0.5
      norm = Math.max(0, Math.min(1, (norm - 0.5) * contrast + 0.5));
      cells.push({ x, y, lum: norm, isBg: isBg[idx] });
    }
  }

  return { gridSize, cells, hasPlainLightBg };
}

class FontEmbedder {
  constructor(regularBuf, boldBuf) {
    this.regularBuf = regularBuf;
    this.boldBuf = boldBuf;
  }

  async buildFontFaceCss(regularText, boldText) {
    const blocks = [];
    const uniqReg = [...new Set((regularText || "").split(""))].join("");
    const uniqBold = [...new Set((boldText || "").split(""))].join("");

    if (uniqReg.length > 0) {
      const sub = await subsetFont(this.regularBuf, uniqReg, {
        targetFormat: "woff2",
      });
      blocks.push(
        `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${sub.toString("base64")}') format('woff2'); }`
      );
    }
    if (uniqBold.length > 0) {
      const sub = await subsetFont(this.boldBuf, uniqBold, {
        targetFormat: "woff2",
      });
      blocks.push(
        `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${sub.toString("base64")}') format('woff2'); }`
      );
    }
    return blocks.join("\n");
  }
}

function wrapSvg({ width, height, fontCss, extraCss, body, palette, radius = 16 }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<style>
${fontCss}
text { font-family: 'JetBrains Mono', monospace; }
.title { font-weight: 700; fill: ${palette.text}; }
.muted { font-weight: 400; fill: ${palette.secondary}; }
${extraCss}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
</style>
<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${radius}" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>
${body}
</svg>
`;
}

function renderCardHeaderBar({ title, command, width, palette, isSample = false }) {
  const parts = [];
  parts.push(
    `<rect x="28" y="25" width="10" height="10" rx="2" fill="${palette.accent}"/>`
  );
  parts.push(
    `<text x="46" y="34" font-size="14" class="title">${escXml(title)}</text>`
  );
  const cmdX = 46 + title.length * 9.2 + 14;
  if (command) {
    parts.push(
      `<text x="${cmdX.toFixed(1)}" y="34" font-size="12" class="muted">${escXml(command)}</text>`
    );
  }
  if (isSample) {
    const pillW = 94;
    const pillX = width - 28 - pillW;
    parts.push(
      `<rect x="${pillX}" y="19" width="${pillW}" height="22" rx="6" fill="${palette.cardInner}" stroke="${palette.border}" stroke-width="1"/>`
    );
    parts.push(
      `<text x="${pillX + pillW / 2}" y="34" text-anchor="middle" font-size="10.5" class="muted">Sample data</text>`
    );
  }
  return parts.join("\n");
}

// ---------------------------------------------------------------------------
// 1. HEADER CARD (1280 x 420)
// ---------------------------------------------------------------------------
async function renderHeaderCard(config, avatarGrid, mode, palette, fontEmbedder) {
  const width = 1280;
  const height = 420;
  const isDark = mode === "dark";
  const shades = palette.portraitShades; // 8 entries: [empty, shade1..shade7]

  // Left: 40x40 portrait grid
  const gSize = avatarGrid.gridSize;
  const pX = 36;
  const pY = 36;
  const pPitch = 8.7;
  const pCell = 7.0;
  const pRadius = 1.6;
  const waveBuckets = 24;

  const portraitBgRects = [];
  const portraitFgRects = [];

  for (const cell of avatarGrid.cells) {
    const cx = (pX + cell.x * pPitch).toFixed(1);
    const cy = (pY + cell.y * pPitch).toFixed(1);

    // Base empty square underneath so clearing reveals clean empty grid
    portraitBgRects.push(
      `<rect x="${cx}" y="${cy}" width="${pCell}" height="${pCell}" rx="${pRadius}" fill="${shades[0]}"/>`
    );

    if (cell.isBg) continue;

    // Map luminance to 1..7 (flip shades between light and dark so portrait always reads clearly)
    const intensity = isDark ? cell.lum : 1 - cell.lum;
    // Skip very lowest dark/light threshold if below backgroundCutoff so empty grid breathes naturally
    const cutoff = config.avatar?.backgroundCutoff ?? 0.05;
    if (intensity < cutoff) continue;

    const mapped = (intensity - cutoff) / Math.max(0.01, 1 - cutoff);
    const shadeIdx = Math.max(1, Math.min(7, 1 + Math.floor(mapped * 6.999)));
    const bucket = Math.min(
      waveBuckets - 1,
      Math.floor(((cell.x + cell.y) / (2 * (gSize - 1))) * waveBuckets)
    );
    portraitFgRects.push(
      `<rect class="pw pw${bucket}" x="${cx}" y="${cy}" width="${pCell}" height="${pCell}" rx="${pRadius}" fill="${shades[shadeIdx]}"/>`
    );
  }

  // Right: 5x7 Pixel Font Name on Contribution Grid
  const rawName = (config.headerName || config.username || "FAVDRIZZ")
    .toUpperCase()
    .slice(0, 8);
  const glyphs = [...rawName].map((ch) => PIXEL_FONT_5X7[ch] ?? PIXEL_FONT_5X7[" "]);
  const textCols =
    glyphs.reduce((sum, g) => sum + g[0].length, 0) + Math.max(0, glyphs.length - 1);
  const padX = textCols >= 40 ? 1 : 2;
  const padY = 2;
  const gridCols = Math.max(27, textCols + padX * 2);
  const gridRows = 7 + padY * 2; // 11 rows

  const rightX = 418;
  const rightMaxW = width - rightX - 36; // 826
  const gap = gridCols > 40 ? 3.2 : 4.0;
  const pitch = Math.min(24, (rightMaxW + gap) / gridCols);
  const cellSize = +(pitch - gap).toFixed(2);
  const cellRx = +(Math.max(2, cellSize * 0.19)).toFixed(2);
  const gridW = gridCols * pitch - gap;
  const gridH = gridRows * pitch - gap;
  const gridStartX = rightX + (rightMaxW - gridW) / 2;
  const gridStartY = 54 + Math.max(0, (190 - gridH) / 2);

  // Build bitmap lookup of lit name cells
  const litSet = new Set();
  let colCursor = Math.floor((gridCols - textCols) / 2);
  for (const glyph of glyphs) {
    const gw = glyph[0].length;
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < gw; c += 1) {
        if (glyph[r][c] === "1") {
          litSet.add(`${colCursor + c},${padY + r}`);
        }
      }
    }
    colCursor += gw + 1;
  }

  const rand = mulberry32(seedFromString(`${rawName}-header-noise`));
  const nameBgRects = [];
  const noiseRects = [];
  const letterRects = [];
  const sweepRects = [];

  for (let r = 0; r < gridRows; r += 1) {
    for (let c = 0; c < gridCols; c += 1) {
      const rxPos = (gridStartX + c * pitch).toFixed(1);
      const ryPos = (gridStartY + r * pitch).toFixed(1);
      const key = `${c},${r}`;

      // Static empty grid square
      nameBgRects.push(
        `<rect x="${rxPos}" y="${ryPos}" width="${cellSize}" height="${cellSize}" rx="${cellRx}" fill="${palette.squares[0]}"/>`
      );

      if (litSet.has(key)) {
        const colDelay = (0.75 + (c / Math.max(1, gridCols - 1)) * 1.45).toFixed(2);
        const sweepDelay = (0.75 + (c / Math.max(1, gridCols - 1)) * 1.45).toFixed(2);
        const litColor = isDark ? palette.squares[3] : palette.squares[3];
        const glowColor = isDark ? palette.squares[4] : "#FF8A80";
        letterRects.push(
          `<rect class="nl" style="animation-delay:${colDelay}s" x="${rxPos}" y="${ryPos}" width="${cellSize}" height="${cellSize}" rx="${cellRx}" fill="${litColor}"/>`
        );
        sweepRects.push(
          `<rect class="ns" style="animation-delay:${sweepDelay}s" x="${rxPos}" y="${ryPos}" width="${cellSize}" height="${cellSize}" rx="${cellRx}" fill="${glowColor}" opacity="0"/>`
        );
      } else {
        // Random contribution graph noise at start of loop
        const roll = rand();
        if (roll < 0.28) {
          const lvl = roll < 0.14 ? 1 : roll < 0.23 ? 2 : 3;
          const nDelay = (rand() * 0.35).toFixed(2);
          noiseRects.push(
            `<rect class="nn" style="animation-delay:${nDelay}s" x="${rxPos}" y="${ryPos}" width="${cellSize}" height="${cellSize}" rx="${cellRx}" fill="${palette.squares[lvl]}" opacity="0"/>`
          );
        }
      }
    }
  }

  const roleY = Math.round(gridStartY + gridH + 54);
  const locY = roleY + 34;

  // CSS keyframes for 12s synchronized loop
  const waveRules = [];
  for (let b = 0; b < waveBuckets; b += 1) {
    const delay = (b * 0.065).toFixed(3);
    waveRules.push(`.pw${b} { animation-delay: ${delay}s; }`);
  }

  const extraCss = `
.pw {
  animation: portraitRipple 12s ease-out infinite backwards;
}
${waveRules.join("\n")}
@keyframes portraitRipple {
  0% { opacity: 0; }
  5% { opacity: 1; }
  80% { opacity: 1; }
  87% { opacity: 0; }
  100% { opacity: 0; }
}
.nn {
  animation: noiseFlash 12s ease-in-out infinite;
}
@keyframes noiseFlash {
  0% { opacity: 0; }
  3% { opacity: 0.9; }
  11% { opacity: 0.85; }
  18% { opacity: 0; }
  92% { opacity: 0; }
  97% { opacity: 0.7; }
  100% { opacity: 0; }
}
.nl {
  animation: letterReveal 12s ease-out infinite backwards;
}
@keyframes letterReveal {
  0% { opacity: 0; }
  4% { opacity: 1; }
  76% { opacity: 1; }
  83% { opacity: 0; }
  100% { opacity: 0; }
}
.ns {
  animation: lightSweep 12s ease-in-out infinite;
}
@keyframes lightSweep {
  0%, 5% { opacity: 0; }
  9% { opacity: 0.85; }
  16% { opacity: 0; }
  46% { opacity: 0; }
  50% { opacity: 0.75; }
  56% { opacity: 0; }
  100% { opacity: 0; }
}
.meta-fade {
  animation: metaReveal 12s ease-out infinite backwards;
  animation-delay: 1.4s;
}
@keyframes metaReveal {
  0% { opacity: 0; }
  6% { opacity: 1; }
  78% { opacity: 1; }
  85% { opacity: 0; }
  100% { opacity: 0; }
}
`;

  const body = `
<g aria-label="Pixel square portrait">
${portraitBgRects.join("\n")}
${portraitFgRects.join("\n")}
</g>
<g aria-label="${escXml(rawName)} pixel name">
${nameBgRects.join("\n")}
${noiseRects.join("\n")}
${letterRects.join("\n")}
${sweepRects.join("\n")}
</g>
<g class="meta-fade">
  <text x="${gridStartX.toFixed(1)}" y="${roleY}" font-size="19" class="title">${escXml(config.role)}</text>
  <rect x="${gridStartX.toFixed(1)}" y="${locY - 10}" width="9" height="9" rx="2" fill="${palette.accent}"/>
  <text x="${(gridStartX + 18).toFixed(1)}" y="${locY}" font-size="14.5" class="muted">${escXml(config.location)}</text>
</g>
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(config.location, config.role);
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// 2. ABOUT CARD — git log --graph (1280 x dynamic)
// ---------------------------------------------------------------------------
async function renderAboutCard(config, mode, palette, fontEmbedder) {
  const width = 1280;
  const rows = config.about ?? [];
  const startY = 86;
  const rowStep = 44;
  const height = Math.max(220, startY + rows.length * rowStep + 22);

  const lineX = 46;
  const firstY = startY;
  const lastY = startY + Math.max(0, rows.length - 1) * rowStep;
  const lineLen = Math.max(1, lastY - firstY);

  const regularChars = ["git log --graph", "about"];
  const boldChars = ["about", "(HEAD -> main)"];

  const rowMarkup = [];
  rows.forEach((item, i) => {
    const cy = startY + i * rowStep;
    const hash = shortHash(`${item.message}|${item.date}`);
    const isHead = i === 0;
    const delay = (0.25 + i * 0.22).toFixed(2);
    regularChars.push(hash, item.message, item.date);

    const headTag = isHead ? "(HEAD -> main) " : "";
    const msgX = isHead ? 268 : 148;

    rowMarkup.push(`
<g class="commit-row" style="animation-delay:${delay}s">
  <circle cx="${lineX}" cy="${cy - 4}" r="${isHead ? 6.5 : 4.8}" fill="${isHead ? palette.accent : palette.card}" stroke="${palette.accent}" stroke-width="${isHead ? 0 : 2.2}"/>
  ${isHead ? `<circle cx="${lineX}" cy="${cy - 4}" r="10.5" fill="none" stroke="${palette.accent}" stroke-opacity="0.32" stroke-width="1.5"/>` : ""}
  <text x="72" y="${cy}" font-size="13.5" fill="${palette.secondary}">${escXml(hash)}</text>
  ${isHead ? `<text x="148" y="${cy}" font-size="13.5" font-weight="700" fill="${palette.accent}">${escXml(headTag)}</text>` : ""}
  <text x="${msgX}" y="${cy}" font-size="14" fill="${palette.text}">${escXml(item.message)}</text>
  <text x="${width - 32}" y="${cy}" text-anchor="end" font-size="13" class="muted">${escXml(item.date)}</text>
</g>`);
  });

  const extraCss = `
.branch-line {
  stroke-dasharray: ${lineLen};
  stroke-dashoffset: 0;
  animation: drawBranch 11s ease-out infinite;
}
@keyframes drawBranch {
  0% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
  2% { opacity: 1; }
  16% { stroke-dashoffset: 0; opacity: 1; }
  82% { stroke-dashoffset: 0; opacity: 1; }
  89% { stroke-dashoffset: ${lineLen}; opacity: 0; }
  100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
}
.commit-row {
  animation: rowSlide 11s ease-out infinite backwards;
}
@keyframes rowSlide {
  0% { opacity: 0; transform: translateY(-6px); }
  5% { opacity: 1; transform: translateY(0); }
  76% { opacity: 1; transform: translateY(0); }
  83% { opacity: 0; transform: translateY(4px); }
  100% { opacity: 0; transform: translateY(-6px); }
}
`;

  const body = `
${renderCardHeaderBar({ title: "about", command: "git log --graph", width, palette })}
<line class="branch-line" x1="${lineX}" y1="${firstY - 4}" x2="${lineX}" y2="${lastY - 4}" stroke="${palette.accent}" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.72"/>
${rowMarkup.join("\n")}
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(
    regularChars.join(""),
    boldChars.join("")
  );
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// 3. STACK CARD — 8 square tiles per row, flipping in one by one (1280 x dynamic)
// ---------------------------------------------------------------------------
async function renderStackCard(config, mode, palette, fontEmbedder) {
  const width = 1280;
  const items = (config.stack ?? []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const padX = 28;
  const gap = 14;
  const tileW = (width - padX * 2 - gap * (cols - 1)) / cols; // ~140.75
  const tileH = 122;
  const startY = 66;
  const height = startY + rows * tileH + (rows - 1) * gap + 28;

  const command = `ls ~/stack | wc -l  ${items.length}`;
  const regularChars = [command];
  const boldChars = ["stack"];

  const tileMarkup = items.map((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = +(padX + c * (tileW + gap)).toFixed(1);
    const y = +(startY + r * (tileH + gap)).toFixed(1);
    const delay = (0.15 + idx * 0.085).toFixed(3);
    regularChars.push(item.name);

    const iconSize = 36;
    const iconX = +(x + (tileW - iconSize) / 2).toFixed(1);
    const iconY = +(y + 24).toFixed(1);
    const iconSvg = renderIconMarkup(item.slug, iconSize, palette);

    return `
<g class="tile" style="animation-delay:${delay}s">
  <rect x="${x}" y="${y}" width="${tileW.toFixed(1)}" height="${tileH}" rx="12" fill="${palette.cardInner}" stroke="${palette.border}" stroke-width="1.2"/>
  <rect x="${(x + tileW - 14).toFixed(1)}" y="${(y + 9).toFixed(1)}" width="5" height="5" rx="1.2" fill="${palette.squares[2]}" opacity="0.65"/>
  <g transform="translate(${iconX}, ${iconY})">
    ${iconSvg}
  </g>
  <text x="${(x + tileW / 2).toFixed(1)}" y="${(y + tileH - 22).toFixed(1)}" text-anchor="middle" font-size="13" fill="${palette.text}">${escXml(item.name)}</text>
</g>`;
  });

  const extraCss = `
.tile {
  transform-box: fill-box;
  transform-origin: center;
  animation: tileFlip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite backwards;
}
@keyframes tileFlip {
  0% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
  4.5% { opacity: 1; transform: scaleX(1.03) scaleY(1); }
  7% { opacity: 1; transform: scaleX(1) scaleY(1); }
  78% { opacity: 1; transform: scaleX(1) scaleY(1); }
  84% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
  100% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
}
`;

  const body = `
${renderCardHeaderBar({ title: "stack", command, width, palette })}
${tileMarkup.join("\n")}
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(
    regularChars.join(""),
    boldChars.join("")
  );
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// 4. STATS CARD — half width (630 x 380), dropping block towers on log scale
// ---------------------------------------------------------------------------
async function renderStatsCard(githubData, mode, palette, fontEmbedder) {
  const width = 630;
  const height = 380;
  const stats = githubData.stats;
  const isSample = Boolean(githubData.isSample);

  const metrics = [
    { label: "Commits", value: stats.commits ?? 0, maxRef: 1800 },
    { label: "PRs", value: stats.prs ?? 0, maxRef: 250 },
    { label: "Issues", value: stats.issues ?? 0, maxRef: 250 },
    { label: "Stars", value: stats.stars ?? 0, maxRef: 600 },
    { label: "Repos", value: stats.repos ?? 0, maxRef: 120 },
  ];

  const maxBlocks = 11;
  const blockW = 58;
  const blockH = 15;
  const blockGap = 4.5;
  const pitchY = blockH + blockGap;
  const baseY = 318;
  const colSpan = (width - 76) / metrics.length;
  const startX = 38 + colSpan / 2;

  const regularChars = ["gh stats", "Sample data"];
  const boldChars = ["stats"];
  const towersMarkup = [];

  metrics.forEach((m, colIdx) => {
    const cx = +(startX + colIdx * colSpan).toFixed(1);
    const bx = +(cx - blockW / 2).toFixed(1);
    const numStr = formatNumber(m.value);
    regularChars.push(m.label);
    boldChars.push(numStr);

    const blocks =
      m.value <= 0
        ? 0
        : Math.min(
            maxBlocks,
            Math.max(
              1,
              Math.round(
                (Math.log10(m.value + 1) / Math.log10(m.maxRef + 1)) * maxBlocks
              )
            )
          );

    // Subtle empty guide slots
    for (let s = 0; s < maxBlocks; s += 1) {
      const sy = +(baseY - (s + 1) * pitchY).toFixed(1);
      towersMarkup.push(
        `<rect x="${bx}" y="${sy}" width="${blockW}" height="${blockH}" rx="3.5" fill="${palette.squares[0]}" opacity="0.55"/>`
      );
    }

    // Active dropping blocks (bottom to top)
    for (let b = 0; b < blocks; b += 1) {
      const sy = +(baseY - (b + 1) * pitchY).toFixed(1);
      const ratio = blocks <= 1 ? 1 : b / (blocks - 1);
      const shadeIdx =
        ratio < 0.25 ? 1 : ratio < 0.55 ? 2 : ratio < 0.85 ? 3 : 4;
      const delay = (0.12 + colIdx * 0.14 + b * 0.06).toFixed(3);
      towersMarkup.push(
        `<rect class="blk" style="animation-delay:${delay}s" x="${bx}" y="${sy}" width="${blockW}" height="${blockH}" rx="3.5" fill="${palette.squares[shadeIdx]}"/>`
      );
    }

    const topY = +(baseY - Math.max(1, blocks) * pitchY - 12).toFixed(1);
    const numDelay = (0.28 + colIdx * 0.14 + blocks * 0.06).toFixed(3);
    towersMarkup.push(
      `<text class="val-pop title" style="animation-delay:${numDelay}s" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" fill="${palette.text}" font-weight="700">${escXml(numStr)}</text>`
    );
    towersMarkup.push(
      `<text x="${cx}" y="${baseY + 26}" text-anchor="middle" font-size="12.5" class="muted">${escXml(m.label)}</text>`
    );
  });

  const extraCss = `
.blk {
  animation: blockDrop 11s cubic-bezier(0.22, 1, 0.36, 1) infinite backwards;
}
@keyframes blockDrop {
  0% { opacity: 0; transform: translateY(-28px); }
  5% { opacity: 1; transform: translateY(2px); }
  7.5% { opacity: 1; transform: translateY(0); }
  79% { opacity: 1; transform: translateY(0); }
  85% { opacity: 0; transform: translateY(10px); }
  100% { opacity: 0; transform: translateY(-28px); }
}
.val-pop {
  animation: valReveal 11s ease-out infinite backwards;
}
@keyframes valReveal {
  0% { opacity: 0; transform: translateY(-6px); }
  5% { opacity: 1; transform: translateY(0); }
  78% { opacity: 1; transform: translateY(0); }
  84% { opacity: 0; transform: translateY(-4px); }
  100% { opacity: 0; transform: translateY(-6px); }
}
`;

  const body = `
${renderCardHeaderBar({ title: "stats", command: "gh stats", width, palette, isSample })}
${towersMarkup.join("\n")}
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(
    regularChars.join(""),
    boldChars.join("")
  );
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// 5. LANGUAGES CARD — half width (630 x 380), 10x10 waffle grid (1% per square)
// ---------------------------------------------------------------------------
async function renderLanguagesCard(githubData, mode, palette, fontEmbedder) {
  const width = 630;
  const height = 380;
  const isDark = mode === "dark";
  const isSample = Boolean(githubData.isSample);

  const rawLangs = (githubData.languages ?? []).filter((l) => (l.bytes ?? 0) > 0);
  const top = rawLangs.slice(0, 5);
  const restBytes = rawLangs.slice(5).reduce((s, l) => s + l.bytes, 0);
  if (restBytes > 0) {
    top.push({ name: "Other", bytes: restBytes });
  }
  const apportioned = apportionTo100(top);

  // Harmonious palette of 6 distinct shades rooted in the red theme
  const langColors = isDark
    ? ["#FF5A5E", "#E1141A", "#B81920", "#8A1D24", "#D4847C", "#6E5553"]
    : ["#E1141A", "#9A0B10", "#F06B62", "#C44545", "#D9948C", "#8F7470"];

  const gridOriginX = 32;
  const gridOriginY = 76;
  const cell = 22;
  const gap = 5.5;
  const pitch = cell + gap;

  // Build 100-cell color list
  const cellColors = [];
  apportioned.forEach((lang, idx) => {
    const color = langColors[idx % langColors.length];
    for (let k = 0; k < lang.pct; k += 1) {
      cellColors.push(color);
    }
  });
  while (cellColors.length < 100) {
    cellColors.push(palette.squares[0]);
  }

  const gridMarkup = [];
  for (let i = 0; i < 100; i += 1) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = +(gridOriginX + c * pitch).toFixed(1);
    const y = +(gridOriginY + r * pitch).toFixed(1);
    const delay = (0.1 + i * 0.017).toFixed(3);
    gridMarkup.push(
      `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4.5" fill="${palette.squares[0]}"/>`
    );
    if (apportioned.length > 0) {
      gridMarkup.push(
        `<rect class="lq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4.5" fill="${cellColors[i]}"/>`
      );
    }
  }

  const legendX = 340;
  const legendStartY = 98;
  const legendStep = 44;
  const regularChars = ["10x10 · 1% each", "Sample data", "No public code yet"];
  const boldChars = ["languages"];
  const legendMarkup = [];

  if (apportioned.length === 0) {
    legendMarkup.push(
      `<text x="${legendX}" y="${legendStartY + 14}" font-size="14" class="muted">No public code yet</text>`
    );
  } else {
    apportioned.forEach((lang, idx) => {
      const color = langColors[idx % langColors.length];
      const y = legendStartY + idx * legendStep;
      const pctText = `${lang.pct}%`;
      const delay = (0.35 + idx * 0.16).toFixed(2);
      regularChars.push(lang.name);
      boldChars.push(pctText);
      legendMarkup.push(`
<g class="leg" style="animation-delay:${delay}s">
  <rect x="${legendX}" y="${y - 12}" width="14" height="14" rx="3.2" fill="${color}"/>
  <text x="${legendX + 24}" y="${y}" font-size="14.5" fill="${palette.text}">${escXml(lang.name)}</text>
  <text x="${width - 30}" y="${y}" text-anchor="end" font-size="14.5" font-weight="700" fill="${palette.text}">${escXml(pctText)}</text>
  <rect x="${legendX}" y="${y + 10}" width="${width - 30 - legendX}" height="4" rx="2" fill="${palette.squares[0]}"/>
  <rect x="${legendX}" y="${y + 10}" width="${Math.max(4, Math.round(((width - 30 - legendX) * lang.pct) / 100))}" height="4" rx="2" fill="${color}"/>
</g>`);
    });
  }

  const extraCss = `
.lq {
  transform-box: fill-box;
  transform-origin: center;
  animation: sqPop 12s ease-out infinite backwards;
}
@keyframes sqPop {
  0% { opacity: 0; transform: scale(0.3); }
  3.5% { opacity: 1; transform: scale(1.08); }
  6% { opacity: 1; transform: scale(1); }
  78% { opacity: 1; transform: scale(1); }
  84% { opacity: 0; transform: scale(0.45); }
  100% { opacity: 0; transform: scale(0.3); }
}
.leg {
  animation: legIn 12s ease-out infinite backwards;
}
@keyframes legIn {
  0% { opacity: 0; transform: translateX(6px); }
  5% { opacity: 1; transform: translateX(0); }
  78% { opacity: 1; transform: translateX(0); }
  84% { opacity: 0; transform: translateX(4px); }
  100% { opacity: 0; transform: translateX(6px); }
}
`;

  const body = `
${renderCardHeaderBar({ title: "languages", command: "10x10 · 1% each", width, palette, isSample })}
${gridMarkup.join("\n")}
${legendMarkup.join("\n")}
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(
    regularChars.join(""),
    boldChars.join("")
  );
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// 6. STREAK CARD — full width (1280 x 300), year graph + longest streak wave
// ---------------------------------------------------------------------------
async function renderStreakCard(githubData, mode, palette, fontEmbedder) {
  const width = 1280;
  const height = 300;
  const isDark = mode === "dark";
  const isSample = Boolean(githubData.isSample);

  const weeks = githubData.calendar?.weeks ?? [];
  const streak = githubData.streak;
  const longestDates = streak?.longest?.dates ?? [];
  const longestIndexMap = new Map(longestDates.map((d, i) => [d, i]));

  const graphX = 62;
  const graphY = 92;
  const cell = 13;
  const gap = 3.2;
  const pitch = cell + gap;
  const cellRx = 2.6;

  const regularChars = [
    "365 days of squares",
    "Sample data",
    "Mon",
    "Wed",
    "Fri",
    "Total contributions",
    "Current streak",
    "Longest streak",
    "days",
    "day",
    "No active streak",
    "No streak yet",
  ];
  const boldChars = ["streak"];

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  // Month labels above weeks
  const monthLabels = [];
  let lastMonth = -1;
  weeks.forEach((week, wIdx) => {
    const firstDay = week[0];
    if (!firstDay) return;
    const monthNum = parseInt(firstDay.date.slice(5, 7), 10) - 1;
    if (monthNum !== lastMonth && (wIdx === 0 || wIdx > 1)) {
      const mx = +(graphX + wIdx * pitch).toFixed(1);
      const label = monthNames[monthNum] ?? "";
      regularChars.push(label);
      monthLabels.push(
        `<text x="${mx}" y="${graphY - 12}" font-size="11.5" class="muted">${label}</text>`
      );
      lastMonth = monthNum;
    }
  });

  // Day-of-week labels
  const dowLabels = [
    { row: 1, text: "Mon" },
    { row: 3, text: "Wed" },
    { row: 5, text: "Fri" },
  ].map(
    ({ row, text }) =>
      `<text x="${graphX - 10}" y="${(graphY + row * pitch + 10).toFixed(1)}" text-anchor="end" font-size="11" class="muted">${text}</text>`
  );

  // Calendar squares + longest streak highlight overlay
  const calBgRects = [];
  const calFgRects = [];
  const streakGlowRects = [];
  const longestLen = Math.max(1, longestDates.length);
  const perStreakDay = Math.min(0.08, 1.35 / longestLen);

  weeks.forEach((week, wIdx) => {
    const wx = +(graphX + wIdx * pitch).toFixed(1);
    const weekDelay = (0.1 + wIdx * 0.022).toFixed(3);
    week.forEach((day, dIdx) => {
      const wy = +(graphY + dIdx * pitch).toFixed(1);
      calBgRects.push(
        `<rect x="${wx}" y="${wy}" width="${cell}" height="${cell}" rx="${cellRx}" fill="${palette.squares[0]}"/>`
      );
      if (day.level > 0) {
        calFgRects.push(
          `<rect class="cd" style="animation-delay:${weekDelay}s" x="${wx}" y="${wy}" width="${cell}" height="${cell}" rx="${cellRx}" fill="${palette.squares[day.level]}"/>`
        );
      }
      if (longestIndexMap.has(day.date)) {
        const sIdx = longestIndexMap.get(day.date);
        const sDelay = (1.55 + sIdx * perStreakDay).toFixed(3);
        const highlightFill = isDark ? "#FF7E82" : "#E1141A";
        const strokeColor = isDark ? "#FBF3EC" : "#1E0B0C";
        streakGlowRects.push(
          `<rect class="st-day" style="animation-delay:${sDelay}s" x="${wx}" y="${wy}" width="${cell}" height="${cell}" rx="${cellRx}" fill="${highlightFill}" stroke="${strokeColor}" stroke-width="1.3"/>`
        );
      }
    });
  });

  // Legend below graph (Less [][][][][] More)
  const legY = graphY + 7 * pitch + 20;
  const legX = graphX;
  regularChars.push("Less", "More", "Longest streak");
  const legendParts = [
    `<text x="${legX}" y="${legY + 10}" font-size="11" class="muted">Less</text>`,
    ...palette.squares.map(
      (col, i) =>
        `<rect x="${legX + 36 + i * 16}" y="${legY}" width="11.5" height="11.5" rx="2.4" fill="${col}"/>`
    ),
    `<text x="${legX + 122}" y="${legY + 10}" font-size="11" class="muted">More</text>`,
    `<rect x="${legX + 182}" y="${legY}" width="11.5" height="11.5" rx="2.4" fill="${isDark ? "#FF7E82" : "#E1141A"}" stroke="${isDark ? "#FBF3EC" : "#1E0B0C"}" stroke-width="1.2"/>`,
    `<text x="${legX + 200}" y="${legY + 10}" font-size="11" class="muted">Longest streak</text>`,
  ];

  // Right stats panel
  const panelX = 954;
  const panelW = width - panelX - 28; // 298
  const totalStr = formatNumber(streak?.total ?? 0);
  const totalRange =
    streak?.rangeStart && streak?.rangeEnd
      ? `${formatShortMonthDay(streak.rangeStart)} - ${formatShortDate(streak.rangeEnd)}`
      : "Past 12 months";

  const curCount = streak?.current?.count ?? 0;
  const curValStr = `${curCount} ${curCount === 1 ? "day" : "days"}`;
  const curRange =
    curCount > 0 && streak.current.start
      ? `${formatShortMonthDay(streak.current.start)} - ${formatShortMonthDay(streak.current.end)}`
      : "No active streak";

  const longCount = streak?.longest?.count ?? 0;
  const longValStr = `${longCount} ${longCount === 1 ? "day" : "days"}`;
  const longRange =
    longCount > 0 && streak.longest.start
      ? `${formatShortMonthDay(streak.longest.start)} - ${formatShortMonthDay(streak.longest.end)}`
      : "No streak yet";

  boldChars.push(totalStr, curValStr, longValStr);
  regularChars.push(totalRange, curRange, longRange);

  const statBoxes = [
    {
      label: "Total contributions",
      value: totalStr,
      sub: totalRange,
      highlight: false,
      delay: "0.7s",
    },
    {
      label: "Current streak",
      value: curValStr,
      sub: curRange,
      highlight: false,
      delay: "1.0s",
    },
    {
      label: "Longest streak",
      value: longValStr,
      sub: longRange,
      highlight: true,
      delay: "1.45s",
    },
  ];

  const boxH = 66;
  const boxGap = 11;
  const boxStartY = 64;
  const statBoxesMarkup = statBoxes.map((box, i) => {
    const by = boxStartY + i * (boxH + boxGap);
    return `
<g class="sbox" style="animation-delay:${box.delay}">
  <rect x="${panelX}" y="${by}" width="${panelW}" height="${boxH}" rx="10" fill="${palette.cardInner}" stroke="${box.highlight ? palette.accent : palette.border}" stroke-width="${box.highlight ? 1.4 : 1.1}"/>
  <text x="${panelX + 16}" y="${by + 21}" font-size="11.5" class="muted">${escXml(box.label)}</text>
  <text x="${panelX + 16}" y="${by + 45}" font-size="19" font-weight="700" fill="${box.highlight ? palette.accent : palette.text}">${escXml(box.value)}</text>
  <text x="${panelX + panelW - 14}" y="${by + 44}" text-anchor="end" font-size="11" class="muted">${escXml(box.sub)}</text>
</g>`;
  });

  const extraCss = `
.cd {
  animation: calReveal 13s ease-out infinite backwards;
}
@keyframes calReveal {
  0% { opacity: 0; }
  4% { opacity: 1; }
  78% { opacity: 1; }
  85% { opacity: 0; }
  100% { opacity: 0; }
}
.st-day {
  animation: streakPulse 13s ease-out infinite backwards;
}
@keyframes streakPulse {
  0% { opacity: 0; }
  3.5% { opacity: 1; }
  74% { opacity: 1; }
  82% { opacity: 0; }
  100% { opacity: 0; }
}
.sbox {
  animation: boxIn 13s ease-out infinite backwards;
}
@keyframes boxIn {
  0% { opacity: 0; transform: translateX(8px); }
  5% { opacity: 1; transform: translateX(0); }
  77% { opacity: 1; transform: translateX(0); }
  84% { opacity: 0; transform: translateX(4px); }
  100% { opacity: 0; transform: translateX(8px); }
}
`;

  const body = `
${renderCardHeaderBar({ title: "streak", command: "365 days of squares", width, palette, isSample })}
${monthLabels.join("\n")}
${dowLabels.join("\n")}
${calBgRects.join("\n")}
${calFgRects.join("\n")}
${streakGlowRects.join("\n")}
${legendParts.join("\n")}
${statBoxesMarkup.join("\n")}
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(
    regularChars.join(""),
    boldChars.join("")
  );
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// 7. LINK BUTTON CARD — 4 individual cards (304 x 104, displayed at 23% each)
// ---------------------------------------------------------------------------
async function renderLinkCard(link, index, mode, palette, fontEmbedder) {
  const width = 304;
  const height = 104;
  const iconSize = 28;
  const iconSvg = renderIconMarkup(link.icon, iconSize, palette);
  const baseDelay = (0.12 + index * 0.16).toFixed(2);

  // Mini decorative 2x2 square pixel accent on right corner
  const cornerX = width - 38;
  const cornerY = 20;
  const cornerSquares = [
    { dx: 0, dy: 0, lvl: 1, d: 0.0 },
    { dx: 10, dy: 0, lvl: 3, d: 0.08 },
    { dx: 0, dy: 10, lvl: 2, d: 0.14 },
    { dx: 10, dy: 10, lvl: 4, d: 0.22 },
  ].map(
    (s) =>
      `<rect class="csq" style="animation-delay:${(parseFloat(baseDelay) + s.d).toFixed(2)}s" x="${cornerX + s.dx}" y="${cornerY + s.dy}" width="7.5" height="7.5" rx="1.8" fill="${palette.squares[s.lvl]}"/>`
  );

  const extraCss = `
.link-body {
  animation: linkIn 10s ease-out infinite backwards;
  animation-delay: ${baseDelay}s;
}
@keyframes linkIn {
  0% { opacity: 0; transform: translateY(6px); }
  6% { opacity: 1; transform: translateY(0); }
  80% { opacity: 1; transform: translateY(0); }
  87% { opacity: 0; transform: translateY(-4px); }
  100% { opacity: 0; transform: translateY(6px); }
}
.csq {
  animation: cornerPop 10s ease-out infinite backwards;
}
@keyframes cornerPop {
  0% { opacity: 0; }
  6% { opacity: 1; }
  80% { opacity: 1; }
  87% { opacity: 0; }
  100% { opacity: 0; }
}
`;

  const body = `
<g class="link-body">
  <rect x="20" y="24" width="56" height="56" rx="13" fill="${palette.cardInner}" stroke="${palette.border}" stroke-width="1.2"/>
  <g transform="translate(34, 38)">
    ${iconSvg}
  </g>
  <text x="92" y="48" font-size="16" class="title">${escXml(link.label)}</text>
  <text x="92" y="70" font-size="12.5" class="muted">${escXml(link.handle)}</text>
</g>
${cornerSquares.join("\n")}
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(link.handle, link.label);
  return wrapSvg({ width, height, fontCss, extraCss, body, palette, radius: 14 });
}

// ---------------------------------------------------------------------------
// 8. FOOTER CARD — git push origin main + square progress bar + Everything up-to-date
// ---------------------------------------------------------------------------
async function renderFooterCard(config, mode, palette, fontEmbedder) {
  const width = 1280;
  const height = 116;
  const command = config.footer?.command ?? "git push origin main";
  const doneText = config.footer?.doneText ?? "Everything up-to-date";

  const barCount = 56;
  const barX = 32;
  const barY = 66;
  const cell = 14;
  const gap = 3.8;
  const pitch = cell + gap;

  const barBg = [];
  const barFg = [];
  for (let i = 0; i < barCount; i += 1) {
    const x = +(barX + i * pitch).toFixed(1);
    const delay = (0.35 + i * 0.032).toFixed(3);
    const ratio = i / (barCount - 1);
    const lvl = ratio < 0.25 ? 1 : ratio < 0.55 ? 2 : ratio < 0.85 ? 3 : 4;
    barBg.push(
      `<rect x="${x}" y="${barY}" width="${cell}" height="${cell}" rx="3" fill="${palette.squares[0]}"/>`
    );
    barFg.push(
      `<rect class="pbar" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${cell}" height="${cell}" rx="3" fill="${palette.squares[lvl]}"/>`
    );
  }

  const doneDelay = (0.35 + barCount * 0.032 + 0.1).toFixed(2);
  const extraCss = `
.cmd-in {
  animation: cmdReveal 11s ease-out infinite backwards;
}
@keyframes cmdReveal {
  0% { opacity: 0; }
  4% { opacity: 1; }
  82% { opacity: 1; }
  89% { opacity: 0; }
  100% { opacity: 0; }
}
.pbar {
  animation: fillSq 11s ease-out infinite backwards;
}
@keyframes fillSq {
  0% { opacity: 0; }
  3% { opacity: 1; }
  76% { opacity: 1; }
  83% { opacity: 0; }
  100% { opacity: 0; }
}
.done-msg {
  animation: doneReveal 11s ease-out infinite backwards;
  animation-delay: ${doneDelay}s;
}
@keyframes doneReveal {
  0% { opacity: 0; transform: translateX(6px); }
  5% { opacity: 1; transform: translateX(0); }
  75% { opacity: 1; transform: translateX(0); }
  82% { opacity: 0; transform: translateX(4px); }
  100% { opacity: 0; transform: translateX(6px); }
}
`;

  const body = `
<g class="cmd-in">
  <rect x="32" y="29" width="9" height="9" rx="2" fill="${palette.accent}"/>
  <text x="50" y="38" font-size="14.5" font-weight="700" fill="${palette.accent}">$</text>
  <text x="68" y="38" font-size="14.5" class="title">${escXml(command)}</text>
</g>
${barBg.join("\n")}
${barFg.join("\n")}
<g class="done-msg">
  <g transform="translate(${width - 234}, 65)">
    <rect x="0" y="0" width="16" height="16" rx="4" fill="${palette.accent}"/>
    <path d="M4.3 8.2L7 10.9L12 5.4" fill="none" stroke="${palette.card}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="${width - 210}" y="78" font-size="14" class="title">${escXml(doneText)}</text>
</g>
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(
    "",
    `$ ${command} ${doneText}`
  );
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// Optional Projects cards (rendered only if config.projects has items)
// ---------------------------------------------------------------------------
async function renderProjectsHeadingCard(count, mode, palette, fontEmbedder) {
  const width = 1280;
  const height = 60;
  const command = `ls ~/projects | head -n ${count}`;
  const body = renderCardHeaderBar({ title: "projects", command, width, palette });
  const fontCss = await fontEmbedder.buildFontFaceCss(command, "projects");
  return wrapSvg({ width, height, fontCss, extraCss: "", body, palette });
}

async function renderProjectCard(proj, index, mode, palette, fontEmbedder) {
  const width = 630;
  const height = 196;
  const delay = (0.15 + index * 0.14).toFixed(2);
  const tags = (proj.tags ?? []).slice(0, 3);
  const regularChars = [proj.description ?? "", proj.language ?? "", ...tags];
  const boldChars = [proj.name ?? ""];

  let tagX = 28;
  const tagMarkup = tags
    .map((t) => {
      const tw = Math.max(54, t.length * 8.2 + 22);
      const el = `<rect x="${tagX}" y="142" width="${tw.toFixed(1)}" height="26" rx="6" fill="${palette.cardInner}" stroke="${palette.border}" stroke-width="1"/>
<text x="${(tagX + tw / 2).toFixed(1)}" y="159" text-anchor="middle" font-size="11.5" class="muted">${escXml(t)}</text>`;
      tagX += tw + 10;
      return el;
    })
    .join("\n");

  const extraCss = `
.pcard {
  animation: pIn 12s ease-out infinite backwards;
  animation-delay: ${delay}s;
}
@keyframes pIn {
  0% { opacity: 0; transform: translateY(8px); }
  5% { opacity: 1; transform: translateY(0); }
  80% { opacity: 1; transform: translateY(0); }
  87% { opacity: 0; transform: translateY(-4px); }
  100% { opacity: 0; transform: translateY(8px); }
}
`;

  const body = `
<g class="pcard">
  <rect x="28" y="28" width="10" height="10" rx="2" fill="${palette.accent}"/>
  <text x="48" y="38" font-size="17" class="title">${escXml(proj.name)}</text>
  <circle cx="${width - 108}" cy="33" r="5" fill="${palette.accent}"/>
  <text x="${width - 96}" y="38" font-size="12.5" class="muted">${escXml(proj.language ?? "")}</text>
  <text x="28" y="84" font-size="13.5" class="muted">${escXml(proj.description ?? "")}</text>
  ${tagMarkup}
</g>
`;

  const fontCss = await fontEmbedder.buildFontFaceCss(
    regularChars.join(""),
    boldChars.join("")
  );
  return wrapSvg({ width, height, fontCss, extraCss, body, palette });
}

// ---------------------------------------------------------------------------
// README.md builder
// ---------------------------------------------------------------------------
function pictureTag(name, alt, widthAttr) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img alt="${escXml(alt)}" src="profile/cards/${name}-dark.svg" width="${widthAttr}"></picture>`;
}

function buildReadme(config) {
  const lines = [];
  const name = config.headerName || config.username;

  lines.push(
    `<p align="center">${pictureTag("header", `${name} — ${config.role} (${config.location})`, "100%")}</p>`
  );
  lines.push("");
  lines.push(
    `<p align="center">${pictureTag("about", `About ${name} as a git log graph`, "100%")}</p>`
  );
  lines.push("");
  lines.push(
    `<p align="center">${pictureTag("stack", `${name}'s tech stack`, "100%")}</p>`
  );
  lines.push("");
  lines.push(
    `<p align="center">${pictureTag("stats", `${config.username}'s GitHub stats`, "49%")}&nbsp;${pictureTag("languages", `${config.username}'s top languages grid`, "49%")}</p>`
  );
  lines.push("");
  lines.push(
    `<p align="center">${pictureTag("streak", `${config.username}'s yearly contribution graph and streak`, "100%")}</p>`
  );

  const projects = (config.projects ?? []).slice(0, 4);
  if (projects.length > 0) {
    lines.push("");
    lines.push(
      `<p align="center">${pictureTag("projects-heading", `${name}'s featured projects`, "100%")}</p>`
    );
    for (let i = 0; i < projects.length; i += 2) {
      const pair = projects.slice(i, i + 2).map((p, j) => {
        const idx = i + j;
        return `<a href="${escXml(p.url)}">${pictureTag(`project-${idx + 1}`, `${p.name} — ${p.description}`, "49%")}</a>`;
      });
      lines.push("");
      lines.push(`<p align="center">${pair.join("&nbsp;")}</p>`);
    }
  }

  const links = config.links ?? [];
  if (links.length > 0) {
    const linkTags = links.map(
      (link) =>
        `<a href="${escXml(link.url)}">${pictureTag(`link-${link.id}`, `${link.label}: ${link.handle}`, "23%")}</a>`
    );
    lines.push("");
    lines.push(`<p align="center">${linkTags.join("&nbsp;")}</p>`);
  }

  lines.push("");
  lines.push(
    `<p align="center">${pictureTag("footer", `${config.footer?.command ?? "git push origin main"} — ${config.footer?.doneText ?? "Everything up-to-date"}`, "100%")}</p>`
  );
  lines.push("");

  return lines.join("\n");
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));

  let githubData;
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    githubData = { isSample: false, ...JSON.parse(raw) };
    console.log("Using fetched GitHub data from profile/data/github.json");
  } catch {
    githubData = buildSampleGithubData(config.username);
    console.log("No profile/data/github.json found — rendering with Sample data");
  }

  const [regularFontBuf, boldFontBuf, avatarGrid] = await Promise.all([
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH),
    processAvatarGrid(config.avatar),
  ]);
  const fontEmbedder = new FontEmbedder(regularFontBuf, boldFontBuf);

  // Clean output directory to avoid stale SVG cards (e.g. if projects were removed)
  await fs.rm(CARDS_DIR, { recursive: true, force: true });
  await fs.mkdir(CARDS_DIR, { recursive: true });

  const written = [];
  for (const mode of ["light", "dark"]) {
    const palette = config.theme[mode];

    const outputs = [
      ["header", await renderHeaderCard(config, avatarGrid, mode, palette, fontEmbedder)],
      ["about", await renderAboutCard(config, mode, palette, fontEmbedder)],
      ["stack", await renderStackCard(config, mode, palette, fontEmbedder)],
      ["stats", await renderStatsCard(githubData, mode, palette, fontEmbedder)],
      ["languages", await renderLanguagesCard(githubData, mode, palette, fontEmbedder)],
      ["streak", await renderStreakCard(githubData, mode, palette, fontEmbedder)],
      ["footer", await renderFooterCard(config, mode, palette, fontEmbedder)],
    ];

    const projects = (config.projects ?? []).slice(0, 4);
    if (projects.length > 0) {
      outputs.push([
        "projects-heading",
        await renderProjectsHeadingCard(projects.length, mode, palette, fontEmbedder),
      ]);
      for (let i = 0; i < projects.length; i += 1) {
        outputs.push([
          `project-${i + 1}`,
          await renderProjectCard(projects[i], i, mode, palette, fontEmbedder),
        ]);
      }
    }

    for (let i = 0; i < (config.links ?? []).length; i += 1) {
      const link = config.links[i];
      outputs.push([
        `link-${link.id}`,
        await renderLinkCard(link, i, mode, palette, fontEmbedder),
      ]);
    }

    for (const [name, svg] of outputs) {
      const file = path.join(CARDS_DIR, `${name}-${mode}.svg`);
      await fs.writeFile(file, svg, "utf8");
      written.push(path.relative(ROOT, file));
    }
  }

  const readme = buildReadme(config);
  await fs.writeFile(README_PATH, readme, "utf8");
  console.log(`Rendered ${written.length} SVG cards and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
