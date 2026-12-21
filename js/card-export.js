/**
 * Printable Winter Christmas Gift Card PNG Exporter
 * Renders a crisp high-resolution baby-blue & white festive voucher card with the QR code.
 */

import { renderQRToCanvas } from "./qr.js";

function drawSnowflake(ctx, x, y, radius, alpha = 0.5) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.lineWidth = Math.max(1.5, radius * 0.14);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.moveTo(0, -radius * 0.55);
    ctx.lineTo(-radius * 0.25, -radius * 0.78);
    ctx.moveTo(0, -radius * 0.55);
    ctx.lineTo(radius * 0.25, -radius * 0.78);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function exportGiftCardPng({ qr, recipient, sender, gameType }) {
  const width = 900;
  const height = 1240;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Background baby-blue & snow-white winter gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#aedfff");
  grad.addColorStop(0.45, "#ddf2ff");
  grad.addColorStop(1, "#ffffff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft snow glow blobs
  const glow1 = ctx.createRadialGradient(160, 140, 10, 160, 140, 320);
  glow1.addColorStop(0, "rgba(255,255,255,0.9)");
  glow1.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  // Decorative snowflakes
  const flakes = [
    [110, 120, 36, 0.75],
    [790, 145, 42, 0.7],
    [140, 1090, 32, 0.55],
    [780, 1060, 38, 0.6],
    [220, 260, 18, 0.65],
    [700, 280, 20, 0.65],
    [85, 620, 22, 0.45],
    [815, 680, 24, 0.45],
  ];
  flakes.forEach(([x, y, r, a]) => drawSnowflake(ctx, x, y, r, a));

  // Inner frosted border
  ctx.save();
  roundRectPath(ctx, 42, 42, width - 84, height - 84, 44);
  ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.stroke();
  ctx.restore();

  // Header text
  ctx.textAlign = "center";
  ctx.fillStyle = "#2f7ec4";
  ctx.font = "800 24px Outfit, -apple-system, sans-serif";
  ctx.fillText("❄   MERRY CHRISTMAS   ❄", width / 2, 138);

  ctx.fillStyle = "#16446e";
  ctx.font = "700 62px 'Playfair Display', Georgia, serif";
  ctx.fillText(`For ${recipient || "Friend"}`, width / 2, 226);

  ctx.fillStyle = "#4b7294";
  ctx.font = "500 28px Outfit, -apple-system, sans-serif";
  ctx.fillText("Scan with your phone to play & claim", width / 2, 286);
  ctx.fillText("your GCash Christmas Lucky Gift!", width / 2, 324);

  // White QR Frame Card
  const frameSize = 530;
  const frameX = (width - frameSize) / 2;
  const frameY = 382;
  ctx.save();
  ctx.shadowColor = "rgba(22, 68, 110, 0.14)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  roundRectPath(ctx, frameX, frameY, frameSize, frameSize, 38);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, frameX, frameY, frameSize, frameSize, 38);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#9ad4ff";
  ctx.stroke();

  // Render crisp QR into offscreen canvas & center inside frame
  const qrCanvas = document.createElement("canvas");
  renderQRToCanvas(qrCanvas, qr, {
    darkColor: "#16446e",
    lightColor: "#ffffff",
    quietZone: 4,
    targetPx: 468,
  });
  const qrX = frameX + Math.floor((frameSize - qrCanvas.width) / 2);
  const qrY = frameY + Math.floor((frameSize - qrCanvas.height) / 2);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, qrX, qrY);

  // Bottom Pill Strip
  const pillW = 540;
  const pillH = 68;
  const pillX = (width - pillW) / 2;
  const pillY = 975;
  roundRectPath(ctx, pillX, pillY, pillW, pillH, 34);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#b8e3ff";
  ctx.stroke();

  ctx.fillStyle = "#16446e";
  ctx.font = "700 26px Outfit, -apple-system, sans-serif";
  const gameText = gameType === "boxes" ? "Frozen Gift Box Pick" : "Winter Lucky Wheel";
  ctx.fillText(`${gameText}  •  From ${sender || "Santa"}`, width / 2, pillY + 43);

  ctx.fillStyle = "#007dfe";
  ctx.font = "700 22px Outfit, -apple-system, sans-serif";
  ctx.fillText("GCash PH Holiday Voucher  ❄️", width / 2, 1110);

  return canvas.toDataURL("image/png");
}

export function exportStandaloneQrPng(qr) {
  const qrCanvas = document.createElement("canvas");
  renderQRToCanvas(qrCanvas, qr, {
    darkColor: "#16446e",
    lightColor: "#ffffff",
    quietZone: 4,
    targetPx: 640,
  });
  return qrCanvas.toDataURL("image/png");
}

/**
 * Exports a crisp winter-themed GCash Express Send Claim Pass PNG
 * showing the winning amount, large readable 09XX GCash number, account name, and ticket ID.
 */
export function exportClaimPassPng({ amount, prettyNumber, accountName, recipient, sender, ticketId }) {
  const width = 900;
  const height = 1040;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Baby-blue & snow-white gradient background
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#aedfff");
  grad.addColorStop(0.5, "#dff3ff");
  grad.addColorStop(1, "#ffffff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  [
    [105, 115, 34, 0.72],
    [795, 130, 38, 0.68],
    [115, 920, 30, 0.55],
    [790, 910, 34, 0.6],
  ].forEach(([x, y, r, a]) => drawSnowflake(ctx, x, y, r, a));

  // Frosted outer card
  roundRectPath(ctx, 48, 48, width - 96, height - 96, 42);
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#007dfe";
  ctx.font = "800 24px Outfit, -apple-system, sans-serif";
  ctx.fillText("GCASH PH  ·  CHRISTMAS CLAIM PASS", width / 2, 134);

  ctx.fillStyle = "#16446e";
  ctx.font = "800 108px Outfit, -apple-system, sans-serif";
  const formattedAmt = `₱${Number(amount).toLocaleString("en-PH")}`;
  ctx.fillText(formattedAmt, width / 2, 260);

  ctx.fillStyle = "#4b7294";
  ctx.font = "600 28px Outfit, -apple-system, sans-serif";
  ctx.fillText(`Won by ${recipient || "Friend"}  •  From ${sender || "Secret Santa"}`, width / 2, 316);

  // Big GCash Number Highlight Box
  roundRectPath(ctx, 100, 375, width - 200, 260, 30);
  ctx.fillStyle = "#f2f9ff";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#8bc8fa";
  ctx.stroke();

  ctx.fillStyle = "#4b7294";
  ctx.font = "700 22px Outfit, -apple-system, sans-serif";
  ctx.fillText("GCASH EXPRESS SEND NUMBER", width / 2, 438);

  ctx.fillStyle = "#005fd1";
  ctx.font = "800 66px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(prettyNumber, width / 2, 526);

  if (accountName) {
    ctx.fillStyle = "#16446e";
    ctx.font = "700 30px Outfit, -apple-system, sans-serif";
    ctx.fillText(accountName, width / 2, 594);
  }

  // Ticket Footer Meta
  ctx.fillStyle = "#4b7294";
  ctx.font = "600 24px Outfit, -apple-system, sans-serif";
  ctx.fillText(`Ticket ID: ${ticketId}`, width / 2, 718);

  ctx.fillStyle = "#2f7ec4";
  ctx.font = "600 24px Outfit, -apple-system, sans-serif";
  ctx.fillText("Send via GCash Express Send  ❄️💙", width / 2, 875);

  return canvas.toDataURL("image/png");
}
