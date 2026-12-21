/**
 * Snowfall Gift — Main Application Controller
 * Handles Sender Studio (QR generation, printable card export, live mobile preview)
 * and Recipient Mobile Experience (Welcome -> Rigged Lucky Draw -> GCash PH Claim).
 */

import { initSnowfall, createConfettiEngine } from "./snow.js";
import { winterAudio } from "./audio.js";
import { encodeQR, renderQRToCanvas, ECC } from "./qr.js";
import {
  encodeVoucherPayload,
  decodeVoucherPayload,
  generateSmartDecoys,
  buildWheelSlices,
} from "./payload.js";
import { WinterWheel, formatPhp } from "./wheel.js";
import { renderGiftBoxes } from "./giftboxes.js";
import { exportGiftCardPng, exportStandaloneQrPng } from "./card-export.js";

// DOM Refs
const studioView = document.getElementById("studio-view");
const receiverView = document.getElementById("receiver-view");
const backToStudioBtn = document.getElementById("back-to-studio-btn");
const soundToggleBtn = document.getElementById("sound-toggle");
const soundIcon = document.getElementById("sound-icon");
const soundLabel = document.getElementById("sound-label");
const toastEl = document.getElementById("toast");

// Studio Form Inputs
const inputRecipient = document.getElementById("input-recipient");
const inputSender = document.getElementById("input-sender");
const inputMessage = document.getElementById("input-message");
const inputAmount = document.getElementById("input-amount");
const inputDecoys = document.getElementById("input-decoys");
const autoDecoysBtn = document.getElementById("auto-decoys-btn");
const amountPresets = document.getElementById("amount-presets");
const inputClaimUrl = document.getElementById("input-claim-url");
const inputClaimCode = document.getElementById("input-claim-code");
const inputInboxType = document.getElementById("input-inbox-type");
const inputInboxNote = document.getElementById("input-inbox-note");
const inputPasscode = document.getElementById("input-passcode");
const inputPasscodeHint = document.getElementById("input-passcode-hint");
const inputBaseUrl = document.getElementById("input-base-url");

// Mode field containers
const modeFields = {
  voucher: document.getElementById("mode-fields-voucher"),
  inbox: document.getElementById("mode-fields-inbox"),
  express: document.getElementById("mode-fields-express"),
};

// Studio Preview & Buttons
const qrCanvas = document.getElementById("qr-canvas");
const qrMeta = document.getElementById("qr-meta");
const previewRecipient = document.getElementById("preview-recipient");
const previewSender = document.getElementById("preview-sender");
const previewGamePill = document.getElementById("preview-game-pill");
const localUrlWarning = document.getElementById("local-url-warning");
const previewReceiverBtn = document.getElementById("preview-receiver-btn");
const downloadCardBtn = document.getElementById("download-card-btn");
const downloadQrBtn = document.getElementById("download-qr-btn");
const copyLinkBtn = document.getElementById("copy-link-btn");

// Receiver Stages
const stageWelcome = document.getElementById("stage-welcome");
const stageGame = document.getElementById("stage-game");
const stageClaim = document.getElementById("stage-claim");

// Receiver Welcome Elements
const rxRecipientName = document.getElementById("rx-recipient-name");
const rxSenderName = document.getElementById("rx-sender-name");
const rxIntroCopy = document.getElementById("rx-intro-copy");
const passcodeGate = document.getElementById("passcode-gate");
const rxPasscodeInput = document.getElementById("rx-passcode-input");
const rxPasscodeHint = document.getElementById("rx-passcode-hint");
const rxPasscodeError = document.getElementById("rx-passcode-error");
const unwrapBtn = document.getElementById("unwrap-btn");

// Receiver Game Elements
const gameTitle = document.getElementById("game-title");
const gameSubtitle = document.getElementById("game-subtitle");
const wheelGameWrap = document.getElementById("wheel-game-wrap");
const boxesGameWrap = document.getElementById("boxes-game-wrap");
const wheelCanvas = document.getElementById("wheel-canvas");
const wheelPointer = document.getElementById("wheel-pointer");
const wheelCenterSpin = document.getElementById("wheel-center-spin");
const spinBtn = document.getElementById("spin-btn");
const giftBoxesGrid = document.getElementById("gift-boxes-grid");
const boxesStatus = document.getElementById("boxes-status");

// Receiver Claim Elements
const rxWinAmount = document.getElementById("rx-win-amount");
const rxWinMessage = document.getElementById("rx-win-message");
const rxWinSender = document.getElementById("rx-win-sender");
const claimUiVoucher = document.getElementById("claim-ui-voucher");
const claimUiInbox = document.getElementById("claim-ui-inbox");
const claimUiExpress = document.getElementById("claim-ui-express");
const claimCodeBlock = document.getElementById("claim-code-block");
const rxClaimCode = document.getElementById("rx-claim-code");
const copyCodeBtn = document.getElementById("copy-code-btn");
const rxClaimLinkBtn = document.getElementById("rx-claim-link-btn");
const demoLinkBanner = document.getElementById("demo-link-banner");
const rxInboxTypeBadge = document.getElementById("rx-inbox-type-badge");
const rxInboxCustomNote = document.getElementById("rx-inbox-custom-note");
const rxInboxSteps = document.getElementById("rx-inbox-steps");
const rxInboxItemLabel = document.getElementById("rx-inbox-item-label");
const openGcashInboxBtn = document.getElementById("open-gcash-inbox-btn");
const openGcashAppBtn = document.getElementById("open-gcash-app-btn");
const rxExpressSender = document.getElementById("rx-express-sender");
const rxExpressSenderStep = document.getElementById("rx-express-sender-step");
const replayBtn = document.getElementById("replay-btn");

// App State
let confetti = null;
let wheel = null;
let currentQr = null;
let currentVoucherUrl = "";
let activeVoucher = null;
let isPreviewingFromStudio = false;

// =========================================================
// UTILITIES
// =========================================================
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

async function copyText(text, successMsg = "Copied to clipboard! ❄️") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    showToast(successMsg);
  }
}

function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function getSelectedRadio(name) {
  const checked = document.querySelector(`input[name="${name}"]:checked`);
  return checked ? checked.value : "";
}

function parseDecoys(str) {
  return String(str || "")
    .split(/[,\s]+/)
    .map((s) => Number(s.replace(/[^\d.]/g, "")))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function getBaseUrl() {
  const custom = inputBaseUrl.value.trim();
  if (custom) {
    return custom.replace(/#.*$/, "");
  }
  return `${window.location.origin}${window.location.pathname}`;
}

function isLocalUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?/i.test(url) || url.startsWith("file:");
}

function getGcashAppDeepLink() {
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) {
    const playFallback = encodeURIComponent(
      "https://play.google.com/store/apps/details?id=com.globe.gcash.android"
    );
    return `intent://#Intent;scheme=gcash;package=com.globe.gcash.android;S.browser_fallback_url=${playFallback};end`;
  }
  return "gcash://";
}

function isMobileDevice() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
}

function sanitizeHttpUrl(url) {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    // Allow users who omit https://
    try {
      const parsed = new URL(`https://${trimmed}`);
      return parsed.href;
    } catch {
      return "";
    }
  }
  return "";
}

// =========================================================
// SENDER STUDIO LOGIC
// =========================================================
function collectStudioVoucher() {
  const amount = Math.max(1, Math.round(Number(inputAmount.value) || 500));
  const decoys = parseDecoys(inputDecoys.value);

  return {
    recipient: inputRecipient.value.trim() || "Friend",
    sender: inputSender.value.trim() || "Secret Santa",
    message: inputMessage.value.trim() || "Merry Christmas! ❄️💙",
    gameType: "wheel",
    amount,
    decoys: decoys.length ? decoys : generateSmartDecoys(amount),
    claimMode: getSelectedRadio("claimMode") || "express",
    claimUrl: sanitizeHttpUrl(inputClaimUrl.value),
    claimCode: inputClaimCode.value.trim(),
    inboxType: inputInboxType.value,
    inboxNote: inputInboxNote.value.trim(),
    passcode: inputPasscode.value.trim(),
    passcodeHint: inputPasscodeHint.value.trim(),
  };
}

function updateModeFieldVisibility() {
  const mode = getSelectedRadio("claimMode") || "express";
  Object.entries(modeFields).forEach(([key, el]) => {
    el.classList.toggle("hidden", key !== mode);
  });
}

function refreshStudioPreview() {
  updateModeFieldVisibility();
  const voucher = collectStudioVoucher();
  const encoded = encodeVoucherPayload(voucher);
  const baseUrl = getBaseUrl();
  currentVoucherUrl = `${baseUrl}#v=${encoded}`;

  // Update visual gift card text
  previewRecipient.textContent = `For ${voucher.recipient}`;
  previewSender.textContent = `From ${voucher.sender}`;
  previewGamePill.textContent =
    voucher.gameType === "boxes" ? "🎁 Frozen Gift Boxes" : "🎡 Lucky Wheel";

  // Localhost warning
  localUrlWarning.classList.toggle("hidden", !isLocalUrl(baseUrl));

  // Generate QR code
  try {
    currentQr = encodeQR(currentVoucherUrl, ECC.M);
    renderQRToCanvas(qrCanvas, currentQr, {
      darkColor: "#16446e",
      lightColor: "#ffffff",
      quietZone: 4,
      targetPx: 240,
    });
    qrMeta.textContent = `QR v${currentQr.version} · ${currentQr.size}×${currentQr.size}`;
  } catch (err) {
    qrMeta.textContent = "Shorten note/link for QR";
    console.error(err);
  }
}

function bindStudioEvents() {
  const form = document.getElementById("voucher-form");
  form.addEventListener("input", refreshStudioPreview);
  form.addEventListener("change", refreshStudioPreview);

  let userEditedDecoys = false;

  inputDecoys.addEventListener("input", () => {
    userEditedDecoys = true;
  });

  amountPresets.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip[data-amount]");
    if (!btn) return;
    const amt = Number(btn.dataset.amount);
    inputAmount.value = amt;
    amountPresets.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
    userEditedDecoys = false;
    inputDecoys.value = generateSmartDecoys(amt).join(", ");
    refreshStudioPreview();
  });

  inputAmount.addEventListener("input", () => {
    const val = Number(inputAmount.value);
    amountPresets.querySelectorAll(".chip").forEach((c) => {
      c.classList.toggle("active", Number(c.dataset.amount) === val);
    });
    if (!userEditedDecoys && val >= 10) {
      inputDecoys.value = generateSmartDecoys(val).join(", ");
    }
  });

  autoDecoysBtn.addEventListener("click", () => {
    const amt = Number(inputAmount.value) || 500;
    userEditedDecoys = false;
    inputDecoys.value = generateSmartDecoys(amt).join(", ");
    refreshStudioPreview();
    showToast("Updated believable PHP decoys! ❄️");
  });

  previewReceiverBtn.addEventListener("click", () => {
    isPreviewingFromStudio = true;
    const voucher = collectStudioVoucher();
    const encoded = encodeVoucherPayload(voucher);
    const decoded = decodeVoucherPayload(encoded);
    openReceiverExperience(decoded, { forceFresh: true });
  });

  downloadCardBtn.addEventListener("click", () => {
    if (!currentQr) return;
    const voucher = collectStudioVoucher();
    const dataUrl = exportGiftCardPng({
      qr: currentQr,
      recipient: voucher.recipient,
      sender: voucher.sender,
      gameType: voucher.gameType,
    });
    const safeName = voucher.recipient.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "gift";
    downloadDataUrl(dataUrl, `christmas-gcash-card-${safeName}.png`);
    showToast("Saved printable Christmas Gift Card PNG! 🎴");
  });

  downloadQrBtn.addEventListener("click", () => {
    if (!currentQr) return;
    const dataUrl = exportStandaloneQrPng(currentQr);
    downloadDataUrl(dataUrl, "christmas-gcash-qr.png");
    showToast("Saved high-res QR Code PNG! ❄️");
  });

  copyLinkBtn.addEventListener("click", () => {
    copyText(currentVoucherUrl, "Copied voucher link! 🔗");
  });
}

// =========================================================
// RECIPIENT MOBILE EXPERIENCE
// =========================================================
function showStage(stageEl) {
  [stageWelcome, stageGame, stageClaim].forEach((s) => {
    s.classList.add("hidden");
    s.classList.remove("active");
  });
  stageEl.classList.remove("hidden");
  stageEl.classList.add("active");
}

function getClaimStorageKey(voucherId) {
  return `snowfall_gift_claimed_${voucherId}`;
}

function openReceiverExperience(voucher, { forceFresh = false } = {}) {
  activeVoucher = voucher;
  studioView.classList.add("hidden");
  receiverView.classList.remove("hidden");
  backToStudioBtn.classList.toggle("hidden", !isPreviewingFromStudio);

  // Populate Welcome Stage
  rxRecipientName.textContent = voucher.recipient;
  rxSenderName.textContent = voucher.sender;
  rxIntroCopy.textContent =
    "Spin the snowy wheel to unwrap your Christmas surprise! ❄️💙";

  // Passcode setup
  rxPasscodeInput.value = "";
  rxPasscodeError.classList.add("hidden");
  if (voucher.passcode) {
    passcodeGate.classList.remove("hidden");
    rxPasscodeHint.textContent = voucher.passcodeHint ? `Hint: ${voucher.passcodeHint}` : "";
  } else {
    passcodeGate.classList.add("hidden");
  }

  // Populate Claim Stage in advance
  populateClaimStage(voucher);

  // If already claimed earlier on this device (and not studio preview), show Claim card directly
  const alreadyClaimed = !forceFresh && localStorage.getItem(getClaimStorageKey(voucher.id)) === "1";
  if (alreadyClaimed) {
    showStage(stageClaim);
  } else {
    showStage(stageWelcome);
  }
}

function enterGameStage() {
  const voucher = activeVoucher;
  showStage(stageGame);

  if (voucher.gameType === "boxes") {
    gameTitle.textContent = "Pick a Frozen Gift Box";
    gameSubtitle.textContent = "One of these snowy gifts is waiting for you!";
    wheelGameWrap.classList.add("hidden");
    boxesGameWrap.classList.remove("hidden");
    boxesStatus.textContent = "Tap any frosted gift box to open it ✨";

    renderGiftBoxes(giftBoxesGrid, boxesStatus, {
      winningAmount: voucher.amount,
      decoys: voucher.decoys,
      onBoxTap: () => winterAudio.playBoxPop(),
      onRevealDone: () => celebrateWin(voucher),
    });
  } else {
    gameTitle.textContent = "Spin the Frost Wheel";
    gameSubtitle.textContent = "Tap SPIN to see what Santa packed for you!";
    boxesGameWrap.classList.add("hidden");
    wheelGameWrap.classList.remove("hidden");
    spinBtn.disabled = false;
    wheelCenterSpin.disabled = false;
    spinBtn.textContent = "❄️ Spin to Win!";

    const { slices, winningIndex } = buildWheelSlices(voucher.amount, voucher.decoys);
    wheel.configure(slices, winningIndex);
  }
}

async function triggerWheelSpin() {
  if (!wheel || wheel.isSpinning || !activeVoucher) return;
  spinBtn.disabled = true;
  wheelCenterSpin.disabled = true;
  spinBtn.textContent = "✨ Spinning through the snow...";

  winterAudio.ensureContext();
  await wheel.spin();

  spinBtn.textContent = `🎉 You landed on ${formatPhp(activeVoucher.amount)}!`;
  setTimeout(() => {
    celebrateWin(activeVoucher);
  }, 1050);
}

function celebrateWin(voucher) {
  if (!isPreviewingFromStudio) {
    try {
      localStorage.setItem(getClaimStorageKey(voucher.id), "1");
    } catch {
      // ignore storage errors in private browsing
    }
  }
  showStage(stageClaim);
  winterAudio.playWinFanfare();
  confetti.burst(130);
  setTimeout(() => confetti.burst(70), 380);
}

function populateClaimStage(voucher) {
  const formattedAmt = Number(voucher.amount).toLocaleString("en-PH");
  rxWinAmount.textContent = formattedAmt;
  rxWinMessage.textContent = voucher.message;
  rxWinSender.textContent = voucher.sender;

  document.querySelectorAll(".claim-btn-amt").forEach((el) => {
    el.textContent = formattedAmt;
  });

  // Hide all 3 claim UI blocks first
  claimUiVoucher.classList.add("hidden");
  claimUiInbox.classList.add("hidden");
  claimUiExpress.classList.add("hidden");

  if (voucher.claimMode === "inbox") {
    claimUiInbox.classList.remove("hidden");
    const isDirectWallet = voucher.inboxType === "Express Send";
    const isAngPao = voucher.inboxType === "Send Ang Pao";
    openGcashInboxBtn.href = getGcashAppDeepLink();

    rxInboxTypeBadge.textContent = "💌 A little surprise is waiting in GCash!";

    if (voucher.inboxNote) {
      rxInboxCustomNote.textContent = voucher.inboxNote;
      rxInboxCustomNote.classList.remove("hidden");
    } else {
      rxInboxCustomNote.classList.add("hidden");
    }

    if (isDirectWallet) {
      rxInboxSteps.classList.add("hidden");
    } else {
      rxInboxItemLabel.textContent = isAngPao ? "Ang Pao" : "Christmas Clip";
      rxInboxSteps.classList.remove("hidden");
    }
  } else if (voucher.claimMode === "express") {
    claimUiExpress.classList.remove("hidden");
    rxExpressSender.textContent = voucher.sender;
    rxExpressSenderStep.textContent = voucher.sender;
    openGcashAppBtn.href = getGcashAppDeepLink();
  } else {
    // Default Mode 1: GCash e-Gift Voucher Link / Code
    claimUiVoucher.classList.remove("hidden");

    if (voucher.claimCode) {
      claimCodeBlock.classList.remove("hidden");
      rxClaimCode.textContent = voucher.claimCode;
    } else {
      claimCodeBlock.classList.add("hidden");
    }

    if (voucher.claimUrl) {
      rxClaimLinkBtn.href = voucher.claimUrl;
      rxClaimLinkBtn.classList.remove("demo-disabled");
      demoLinkBanner.classList.add("hidden");
    } else {
      rxClaimLinkBtn.href = "#demo-claim";
      rxClaimLinkBtn.classList.add("demo-disabled");
      demoLinkBanner.classList.remove("hidden");
    }
  }
}

function bindReceiverEvents() {
  unwrapBtn.addEventListener("click", () => {
    if (!activeVoucher) return;
    if (activeVoucher.passcode) {
      const entered = rxPasscodeInput.value.trim().toLowerCase();
      if (entered !== activeVoucher.passcode.trim().toLowerCase()) {
        rxPasscodeError.classList.remove("hidden");
        rxPasscodeInput.focus();
        return;
      }
    }
    winterAudio.playUnwrap();
    enterGameStage();
  });

  rxPasscodeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") unwrapBtn.click();
  });

  spinBtn.addEventListener("click", triggerWheelSpin);
  wheelCenterSpin.addEventListener("click", triggerWheelSpin);

  copyCodeBtn.addEventListener("click", () => {
    if (!activeVoucher?.claimCode) return;
    copyText(activeVoucher.claimCode, "Voucher code copied! 💙");
  });

  rxClaimLinkBtn.addEventListener("click", (e) => {
    if (!activeVoucher?.claimUrl) {
      e.preventDefault();
      showToast("Preview mode — attach your GCash e-gift link in Studio!");
    }
  });

  const handleOpenGcashClick = (e) => {
    if (!isMobileDevice()) {
      e.preventDefault();
      showToast("On iPhone & Android, this opens the GCash app directly! 📱");
    }
  };
  openGcashAppBtn.addEventListener("click", handleOpenGcashClick);
  openGcashInboxBtn.addEventListener("click", handleOpenGcashClick);

  replayBtn.addEventListener("click", () => {
    if (!activeVoucher) return;
    winterAudio.playUnwrap();
    enterGameStage();
  });

  backToStudioBtn.addEventListener("click", () => {
    isPreviewingFromStudio = false;
    receiverView.classList.add("hidden");
    studioView.classList.remove("hidden");
    backToStudioBtn.classList.add("hidden");
  });
}

// =========================================================
// ROUTING & INITIALIZATION
// =========================================================
function routeFromHash() {
  const hash = window.location.hash || "";
  const match = hash.match(/v=([A-Za-z0-9_-]+)/);
  if (match) {
    const decoded = decodeVoucherPayload(match[1]);
    if (decoded) {
      isPreviewingFromStudio = false;
      openReceiverExperience(decoded);
      return;
    }
  }
  // Default: open Sender Studio
  receiverView.classList.add("hidden");
  studioView.classList.remove("hidden");
  backToStudioBtn.classList.add("hidden");
  refreshStudioPreview();
}

function init() {
  initSnowfall(document.getElementById("snow-canvas"));
  confetti = createConfettiEngine(document.getElementById("confetti-canvas"));

  wheel = new WinterWheel(wheelCanvas, {
    pointerEl: wheelPointer,
    onTick: (slowness) => winterAudio.playTick(slowness),
  });

  soundToggleBtn.addEventListener("click", () => {
    const on = winterAudio.toggle();
    soundIcon.textContent = on ? "🔔" : "🔕";
    soundLabel.textContent = on ? "Sound" : "Muted";
  });

  bindStudioEvents();
  bindReceiverEvents();

  window.addEventListener("hashchange", routeFromHash);
  routeFromHash();
}

init();
