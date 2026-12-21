/**
 * Compact URL-Hash Voucher Codec
 * Encodes voucher settings into a short obfuscated `#v=...` fragment so no backend
 * is required and casual glances at the URL don't spoil the rigged gift amount or code.
 */

const OBFUSCATION_KEY = "SNOWFALL-XMAS-PH-2026";

function xorBytes(bytes) {
  const keyBytes = new TextEncoder().encode(OBFUSCATION_KEY);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[i] ^ keyBytes[i % keyBytes.length] ^ ((i * 31) & 0xff);
  }
  return out;
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(str) {
  const padLen = (4 - (str.length % 4)) % 4;
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  if (typeof atob === "function") {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

/**
 * Deterministic short voucher ID (for localStorage claim persistence)
 */
export function computeVoucherId(encoded) {
  let hash = 2166136261;
  for (let i = 0; i < encoded.length; i++) {
    hash ^= encoded.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return "xmas_" + (hash >>> 0).toString(36);
}

/**
 * Compact schema mapping to keep QR codes low-density & super fast to scan on mobile.
 */
export function encodeVoucherPayload(voucher) {
  const compact = {
    v: 1,
    r: (voucher.recipient || "Friend").trim(),
    s: (voucher.sender || "Secret Santa").trim(),
    m: (voucher.message || "").trim(),
    g: "w",
    a: Math.max(1, Math.round(Number(voucher.amount) || 500)),
    d: Array.isArray(voucher.decoys)
      ? voucher.decoys.map((n) => Math.max(1, Math.round(Number(n)))).filter(Boolean).slice(0, 9)
      : [],
    c: voucher.claimMode || "express",
  };

  if (compact.c === "voucher") {
    if (voucher.claimUrl) compact.u = voucher.claimUrl.trim();
    if (voucher.claimCode) compact.k = voucher.claimCode.trim();
  } else if (compact.c === "inbox") {
    compact.it = voucher.inboxType || "Send with a Clip";
    if (voucher.inboxNote) compact.in = voucher.inboxNote.trim();
  }

  if (voucher.passcode && voucher.passcode.trim()) {
    compact.p = voucher.passcode.trim();
    if (voucher.passcodeHint) compact.ph = voucher.passcodeHint.trim();
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(compact));
  return bytesToBase64Url(xorBytes(jsonBytes));
}

export function decodeVoucherPayload(encoded) {
  try {
    const raw = xorBytes(base64UrlToBytes(encoded));
    const json = new TextDecoder().decode(raw);
    const c = JSON.parse(json);
    if (!c || typeof c !== "object" || typeof c.a !== "number") {
      return null;
    }

    return {
      id: computeVoucherId(encoded),
      recipient: c.r || "Friend",
      sender: c.s || "Secret Santa",
      message: c.m || "Merry Christmas! ❄️💙",
      gameType: c.g === "b" ? "boxes" : "wheel",
      amount: c.a,
      decoys: Array.isArray(c.d) ? c.d : [],
      claimMode: c.c || "express",
      claimUrl: c.u || "",
      claimCode: c.k || "",
      inboxType: c.it || "Send with a Clip",
      inboxNote: c.in || "",
      passcode: c.p || "",
      passcodeHint: c.ph || "",
    };
  } catch {
    return null;
  }
}

/**
 * Rounds an amount cleanly to realistic Philippine peso bill denominations
 * proportional to the scale of the winning amount.
 */
function snapToRealisticPhp(raw, step) {
  return Math.max(step, Math.round(raw / step) * step);
}

/**
 * Generates believable PHP aguinaldo decoy amounts proportional to ANY winning amount
 * (no absurd 40x gaps like ₱50 next to ₱2,000, and matching granularity so the winning
 * amount blends in naturally), returned in scattered high/low order.
 */
export function generateSmartDecoys(winningAmount) {
  const win = Math.max(10, Math.round(Number(winningAmount) || 500));

  // Curated natural PHP bill spreads for common gift amounts
  const curated = {
    100: [50, 60, 80, 120, 150, 200, 250],
    200: [100, 150, 250, 300, 350, 400, 500],
    300: [150, 200, 250, 400, 500, 600, 700],
    500: [200, 300, 400, 600, 700, 800, 1000],
    1000: [500, 600, 700, 800, 1200, 1500, 2000],
    1500: [800, 1000, 1200, 1800, 2000, 2500, 3000],
    2000: [1000, 1200, 1500, 1800, 2500, 3000, 3500],
    3000: [1500, 2000, 2500, 3500, 4000, 4500, 5000],
    5000: [2000, 2500, 3000, 4000, 6000, 7000, 8000],
    10000: [4000, 5000, 6000, 8000, 12000, 15000, 20000],
  };

  let picked = [];
  if (curated[win]) {
    picked = [...curated[win]];
  } else {
    // Pick a natural bill step matching both the magnitude and granularity of `win`
    let step;
    if (win < 200) step = 20;
    else if (win < 600) step = win % 50 === 0 ? 50 : 25;
    else if (win < 1500) step = win % 100 === 0 ? 100 : 50;
    else if (win < 4000) step = win % 500 === 0 ? 250 : 100;
    else if (win < 12000) step = 500;
    else step = 1000;

    // Balanced realistic multipliers around the winning amount (4 lower/close, 3 higher)
    const multipliers = [0.4, 0.55, 0.7, 0.85, 1.2, 1.45, 1.75, 2.0, 0.3, 1.1, 1.3, 0.9];
    const unique = new Set();
    for (const m of multipliers) {
      const candidate = snapToRealisticPhp(win * m, step);
      if (candidate > 0 && candidate !== win) {
        unique.add(candidate);
      }
      if (unique.size >= 7) break;
    }
    let offset = 1;
    while (unique.size < 7) {
      const up = win + offset * step;
      const down = win - offset * step;
      if (down > 0 && down !== win) unique.add(down);
      if (unique.size < 7 && up !== win) unique.add(up);
      offset++;
    }
    picked = Array.from(unique).slice(0, 7);
  }

  // Interleave high and low values so decoys are scattered cleanly
  const sorted = picked.slice(0, 7).sort((a, b) => a - b);
  const lows = sorted.slice(0, 3);
  const highs = sorted.slice(3).reverse();
  const scattered = [];
  for (let i = 0; i < 4; i++) {
    if (highs[i] !== undefined) scattered.push(highs[i]);
    if (lows[i] !== undefined) scattered.push(lows[i]);
  }
  return scattered.slice(0, 7);
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Build the 8 wheel slices with low and high numbers deliberately scattered
 * (alternating high/low around the wheel) and return the winning slice index.
 */
export function buildWheelSlices(winningAmount, decoys) {
  const win = Math.max(1, Math.round(Number(winningAmount) || 500));
  const cleanDecoys = (decoys || [])
    .map((n) => Math.round(Number(n)))
    .filter((n) => Number.isFinite(n) && n > 0 && n !== win);

  const fallback = generateSmartDecoys(win);
  const picked = [];
  for (const d of [...cleanDecoys, ...fallback]) {
    if (!picked.includes(d)) picked.push(d);
    if (picked.length === 7) break;
  }
  while (picked.length < 7) {
    picked.push(Math.max(20, Math.round(win * (0.25 + picked.length * 0.2))));
  }

  // Sort all 8 prizes, split into 4 low & 4 high, shuffle each half, then interleave
  const allEight = [...picked, win].sort((a, b) => a - b);
  const lows = shuffleArray(allEight.slice(0, 4));
  const highs = shuffleArray(allEight.slice(4, 8));

  const slices = [];
  for (let i = 0; i < 4; i++) {
    slices.push(highs[i], lows[i]);
  }

  const winningIndex = slices.indexOf(win);
  return { slices, winningIndex };
}
