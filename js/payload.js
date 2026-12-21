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

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Checks whether a circular arrangement of numbers feels too ordered or clumped:
 * - No 3 consecutive slices strictly ascending or strictly descending
 * - No 3 consecutive slices all from the low half or all from the high half
 */
function isWellRandomized(arr) {
  const n = arr.length;
  if (n < 4) return true;
  const sorted = [...arr].sort((a, b) => a - b);
  const median = sorted[Math.floor(n / 2)];

  for (let i = 0; i < n; i++) {
    const a = arr[i];
    const b = arr[(i + 1) % n];
    const c = arr[(i + 2) % n];
    // Reject 3-in-a-row strictly ascending or descending
    if ((a < b && b < c) || (a > b && b > c)) return false;
    // Reject 3-in-a-row all high or all low
    const hiA = a >= median;
    const hiB = b >= median;
    const hiC = c >= median;
    if (hiA === hiB && hiB === hiC) return false;
  }
  return true;
}

/**
 * Generates exciting decoy PHP amounts around the chosen winning amount,
 * truly shuffled so low and high numbers are randomized (never in order).
 */
export function generateSmartDecoys(winningAmount) {
  const win = Math.max(1, Math.round(Number(winningAmount) || 500));
  const standardPool = [50, 100, 150, 200, 250, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 5000];
  const candidates = standardPool.filter((n) => n !== win);

  const smaller = candidates.filter((n) => n < win).slice(-3);
  const larger = candidates.filter((n) => n > win).slice(0, 4);
  const combined = [...smaller, ...larger];

  if (combined.length < 7) {
    for (const extra of candidates) {
      if (!combined.includes(extra)) combined.push(extra);
      if (combined.length >= 7) break;
    }
  }

  const base = combined.slice(0, 7);
  for (let attempt = 0; attempt < 40; attempt++) {
    const shuffled = shuffleArray(base);
    if (isWellRandomized(shuffled)) return shuffled;
  }
  return shuffleArray(base);
}

/**
 * Build the 8 wheel slices with low and high numbers genuinely randomized
 * (strictly alternating shuffled high & low halves so no 3 slices can ever be in order
 * and highs/lows are never clumped together), returning the winning slice index.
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

  // Sort all 8, split into 4 low & 4 high, randomly shuffle each half, and alternate
  const sorted = [...picked, win].sort((a, b) => a - b);
  const lows = shuffleArray(sorted.slice(0, 4));
  const highs = shuffleArray(sorted.slice(4, 8));
  const startWithHigh = Math.random() < 0.5;

  const slices = [];
  for (let i = 0; i < 4; i++) {
    if (startWithHigh) slices.push(highs[i], lows[i]);
    else slices.push(lows[i], highs[i]);
  }

  const winningIndex = slices.indexOf(win);
  return { slices, winningIndex };
}
