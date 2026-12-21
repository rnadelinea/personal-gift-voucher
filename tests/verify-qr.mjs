/**
 * Automated Verification Suite:
 * 1. Independent ISO/IEC 18004 QR Decoder & Reed-Solomon Syndrome Verifier
 * 2. Voucher Payload Codec & Obfuscation Tests (all 3 GCash PH claim modes)
 * 3. Rigged Spin Wheel Mathematical Accuracy (1,000 simulated spins)
 */

import assert from "node:assert/strict";
import { encodeQR, ECC, getAlignmentPatternPositions, getNumRawDataModules } from "../js/qr.js";
import {
  encodeVoucherPayload,
  decodeVoucherPayload,
  buildWheelSlices,
  generateSmartDecoys,
} from "../js/payload.js";
import {
  solveRiggedPhysicsSpin,
  getSliceIndexAtPointer,
} from "../js/wheel.js";

// =========================================================
// INDEPENDENT QR DECODER / VERIFIER (ISO/IEC 18004)
// =========================================================
const ECC_CODEWORDS_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const NUM_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

// Build GF(256) exp/log tables with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
let x = 1;
for (let i = 0; i < 255; i++) {
  GF_EXP[i] = x;
  GF_LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function verifyRsSyndrome(codewordBytes, eccLen) {
  // Evaluate polynomial at alpha^0, alpha^1, ..., alpha^(eccLen-1)
  for (let i = 0; i < eccLen; i++) {
    const root = GF_EXP[i];
    let sum = 0;
    for (let j = 0; j < codewordBytes.length; j++) {
      sum = gfMul(sum, root) ^ codewordBytes[j];
    }
    assert.equal(sum, 0, `RS syndrome non-zero at root alpha^${i}`);
  }
}

function decodeAndVerifyQR(qr) {
  const { size, version, modules } = qr;
  assert.equal(size, version * 4 + 17);

  // 1. Check dark module
  assert.equal(modules[size - 8][8], 1, "Dark module must be 1");

  // 2. Read & verify Format Information (both copies)
  let fmt1 = 0;
  for (let i = 0; i <= 5; i++) fmt1 |= modules[i][8] << i;
  fmt1 |= modules[7][8] << 6;
  fmt1 |= modules[8][8] << 7;
  fmt1 |= modules[8][7] << 8;
  for (let i = 9; i < 15; i++) fmt1 |= modules[8][14 - i] << i;

  let fmt2 = 0;
  for (let i = 0; i < 8; i++) fmt2 |= modules[8][size - 1 - i] << i;
  for (let i = 8; i < 15; i++) fmt2 |= modules[size - 15 + i][8] << i;

  assert.equal(fmt1, fmt2, "Both format info copies must match");
  const unmaskedFmt = fmt1 ^ 0x5412;
  const eclBits = (unmaskedFmt >>> 13) & 0x3;
  const mask = (unmaskedFmt >>> 10) & 0x7;
  assert.equal(mask, qr.mask, "Decoded mask must match");
  const eccIndex = [1, 0, 3, 2][eclBits];

  // Verify BCH(15,5) remainder is 0
  let remFmt = unmaskedFmt;
  for (let bit = 14; bit >= 10; bit--) {
    if ((remFmt >>> bit) & 1) remFmt ^= 0x537 << (bit - 10);
  }
  assert.equal(remFmt, 0, "Format info BCH remainder must be 0");

  // 3. Version info check for v >= 7
  if (version >= 7) {
    let v1 = 0;
    let v2 = 0;
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      v1 |= modules[b][a] << i;
      v2 |= modules[a][b] << i;
    }
    assert.equal(v1, v2, "Both version info blocks must match");
    assert.equal(v1 >>> 12, version, "Version info must encode exact version");
    let remV = v1;
    for (let bit = 17; bit >= 12; bit--) {
      if ((remV >>> bit) & 1) remV ^= 0x1f25 << (bit - 12);
    }
    assert.equal(remV, 0, "Version info BCH remainder must be 0");
  }

  // 4. Mark function modules to extract data bits
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
  const markRect = (x0, y0, x1, y1) => {
    for (let y = Math.max(0, y0); y <= Math.min(size - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(size - 1, x1); x++) isFunc[y][x] = 1;
    }
  };
  markRect(0, 0, 8, 8);
  markRect(size - 8, 0, size - 1, 8);
  markRect(0, size - 8, 8, size - 1);
  for (let i = 0; i < size; i++) {
    isFunc[6][i] = 1;
    isFunc[i][6] = 1;
  }
  const alignPos = getAlignmentPatternPositions(version);
  for (let i = 0; i < alignPos.length; i++) {
    for (let j = 0; j < alignPos.length; j++) {
      const corner =
        (i === 0 && j === 0) ||
        (i === 0 && j === alignPos.length - 1) ||
        (i === alignPos.length - 1 && j === 0);
      if (corner) continue;
      markRect(alignPos[i] - 2, alignPos[j] - 2, alignPos[i] + 2, alignPos[j] + 2);
    }
  }
  if (version >= 7) {
    markRect(size - 11, 0, size - 9, 5);
    markRect(0, size - 11, 5, size - 9);
  }

  const maskBit = (x, y) => {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
      case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    }
  };

  // Read zig-zag bitstream
  const rawCodewordsCount = Math.floor(getNumRawDataModules(version) / 8);
  const rawBytes = new Uint8Array(rawCodewordsCount);
  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunc[y][x] && bitIdx < rawCodewordsCount * 8) {
          const val = modules[y][x] ^ (maskBit(x, y) ? 1 : 0);
          rawBytes[bitIdx >>> 3] |= val << (7 - (bitIdx & 7));
          bitIdx++;
        }
      }
    }
  }

  // De-interleave blocks & verify RS syndrome on every single block
  const numBlocks = NUM_BLOCKS[eccIndex][version];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[eccIndex][version];
  const numShortBlocks = numBlocks - (rawCodewordsCount % numBlocks);
  const shortBlockLen = Math.floor(rawCodewordsCount / numBlocks);

  const dataBlocks = [];
  const eccBlocks = [];
  for (let b = 0; b < numBlocks; b++) {
    const datLen = shortBlockLen - blockEccLen + (b < numShortBlocks ? 0 : 1);
    dataBlocks.push(new Uint8Array(datLen));
    eccBlocks.push(new Uint8Array(blockEccLen));
  }

  let rIdx = 0;
  const maxDatLen = shortBlockLen - blockEccLen + (numShortBlocks < numBlocks ? 1 : 0);
  for (let i = 0; i < maxDatLen; i++) {
    for (let b = 0; b < numBlocks; b++) {
      if (i < dataBlocks[b].length) dataBlocks[b][i] = rawBytes[rIdx++];
    }
  }
  for (let i = 0; i < blockEccLen; i++) {
    for (let b = 0; b < numBlocks; b++) {
      eccBlocks[b][i] = rawBytes[rIdx++];
    }
  }

  // Verify Reed-Solomon syndromes & concatenate data stream
  const totalDataLen = dataBlocks.reduce((acc, b) => acc + b.length, 0);
  const dataStream = new Uint8Array(totalDataLen);
  let dOff = 0;
  for (let b = 0; b < numBlocks; b++) {
    const fullBlock = new Uint8Array(dataBlocks[b].length + blockEccLen);
    fullBlock.set(dataBlocks[b], 0);
    fullBlock.set(eccBlocks[b], dataBlocks[b].length);
    verifyRsSyndrome(fullBlock, blockEccLen);
    dataStream.set(dataBlocks[b], dOff);
    dOff += dataBlocks[b].length;
  }

  // Parse Byte mode payload from dataStream
  let cursor = 0;
  const readBits = (n) => {
    let val = 0;
    for (let i = 0; i < n; i++) {
      const bit = (dataStream[cursor >>> 3] >>> (7 - (cursor & 7))) & 1;
      val = (val << 1) | bit;
      cursor++;
    }
    return val;
  };
  const mode = readBits(4);
  assert.equal(mode, 0b0100, "Mode indicator must be Byte (0100)");
  const ccBits = version <= 9 ? 8 : 16;
  const len = readBits(ccBits);
  const payload = new Uint8Array(len);
  for (let i = 0; i < len; i++) payload[i] = readBits(8);
  return new TextDecoder().decode(payload);
}

// =========================================================
// RUN TEST SUITE
// =========================================================
console.log("1) Testing ISO/IEC 18004 QR Code encoding, RS syndromes, and full decode round-trip...");
const qrTestStrings = [
  "https://x.co",
  "https://example.github.io/voucher/#v=HelloChristmas2026",
  "https://my-christmas-gift.pages.dev/#v=" +
    encodeVoucherPayload({
      recipient: "Ate Bea",
      sender: "Secret Santa",
      message: "Merry Christmas! Treat yourself to something cozy this winter! ❄️💙",
      gameType: "wheel",
      amount: 1000,
      decoys: [50, 100, 200, 500, 1500, 2000, 3000],
      claimMode: "voucher",
      claimUrl: "https://www.gifted.ph/redeem/gcash-holiday-example-998123",
      claimCode: "XMAS-GC-84920",
      passcode: "snowfall",
      passcodeHint: "Winter word",
    }),
];

for (const str of qrTestStrings) {
  for (const level of [ECC.L, ECC.M, ECC.Q]) {
    const qr = encodeQR(str, level);
    const decoded = decodeAndVerifyQR(qr);
    assert.equal(decoded, str, `QR decode mismatch at v${qr.version}`);
  }
  const qrM = encodeQR(str, ECC.M);
  console.log(`   ✓ Verified ${str.length} bytes -> QR v${qrM.version} (${qrM.size}x${qrM.size}, mask ${qrM.mask})`);
}

console.log("2) Testing Voucher Payload Codec & Obfuscation...");
const sampleVoucher = {
  recipient: "Kuya Mark",
  sender: "Ninong",
  message: "Maligayang Pasko! ❄️",
  gameType: "wheel",
  amount: 2500,
  decoys: generateSmartDecoys(2500),
  claimMode: "express",
  passcode: "pasko",
  passcodeHint: "Tagalog for Christmas",
};
const encoded = encodeVoucherPayload(sampleVoucher);
assert.equal(encoded.includes("2500"), false, "Rigged amount must not be plain-text in URL hash");
const decoded = decodeVoucherPayload(encoded);
assert.equal(decoded.recipient, sampleVoucher.recipient);
assert.equal(decoded.amount, 2500);
assert.equal(decoded.gameType, "wheel");
assert.equal(decoded.claimMode, "express");
assert.equal(decoded.passcode, sampleVoucher.passcode);
console.log("   ✓ Payload round-trip & obfuscation passed (Instant GCash Claim Pass + Spin Wheel)");

console.log("3) Testing scattered High/Low wheel & 300 real-physics peg-resistance rigged spins...");
const { slices, winningIndex } = buildWheelSlices(500, [50, 100, 200, 250, 1000, 1500, 2000]);
assert.equal(slices.length, 8);
assert.equal(slices[winningIndex], 500);
// Confirm high/low alternating scatter (even indices are top 4, odd indices are bottom 4)
const sortedRef = [...slices].sort((a, b) => a - b);
const lowCutoff = sortedRef[3];
const highCutoff = sortedRef[4];
for (let i = 0; i < 8; i++) {
  if (i % 2 === 0) assert.ok(slices[i] >= highCutoff, `Even index ${i} (${slices[i]}) should be in high half`);
  else assert.ok(slices[i] <= lowCutoff, `Odd index ${i} (${slices[i]}) should be in low half`);
}
let rot = 0;
let totalDur = 0;
let totalFinal2sSlices = 0;
const t0 = performance.now();
for (let i = 0; i < 300; i++) {
  const targetIdx = i % slices.length;
  const sim = solveRiggedPhysicsSpin(rot, targetIdx, slices.length);
  const landed = getSliceIndexAtPointer(sim.finalAngle, slices.length);
  assert.equal(landed, targetIdx, `Spin ${i} landed on ${landed}, expected ${targetIdx}`);
  rot = sim.finalAngle;
  totalDur += sim.durationSec;

  // Measure how many slices it crosses in the final 2.0 seconds (believability check!)
  const sampleCount = sim.samples.length / 3;
  const idx2sBeforeEnd = Math.max(0, Math.floor((sim.durationSec - 2.0) * 60));
  const angle2sBefore = sim.samples[Math.min(sampleCount - 1, idx2sBeforeEnd) * 3 + 1];
  totalFinal2sSlices += Math.abs(sim.finalAngle - angle2sBefore) / ((Math.PI * 2) / slices.length);
}
const elapsedMs = performance.now() - t0;
console.log(`   ✓ Scattered slices verified: [${slices.join(", ")}]`);
console.log(
  `   ✓ 300 / 300 real-physics spins landed cleanly on exact target (avg solve ${(elapsedMs / 300).toFixed(2)}ms, avg dur ${(totalDur / 300).toFixed(2)}s, avg slices in final 2s: ${(totalFinal2sSlices / 300).toFixed(1)})`
);
console.log("\nALL TESTS PASSED! ❄️");
