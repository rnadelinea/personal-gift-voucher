# ❄️ Snowfall Gift — Winter Christmas GCash PH Lucky Voucher

A personal, zero-backend **Winter / Snowy Christmas** gift voucher web app (Baby Blue & Snow White theme) with a **rigged suspense spin wheel**, printable **mobile QR gift cards**, and **GCash PH claim flows**.

**Live Site:** https://rnadelinea.github.io/personal-gift-voucher/

## Features
- **Winter Christmas Theme:** Baby blue & crisp snow-white frosted-glass UI, live falling snow canvas, celebration confetti burst, and zero-dependency Web Audio winter chimes & wheel peg ticks (with a Sound toggle).
- **🎡 Rigged Winter Spin Wheel:**
  - 8-slice snowy prize wheel with **randomized High/Low scattered decoy amounts** (never in ascending/descending order).
  - Smooth, gradual deceleration (`~8.8–10.2s`, `6–8` rotations) with live peg-driven pointer deflection and nail-biting **near-miss peg endings**—guaranteed to land on your chosen ₱ gift amount every time.
- **3 GCash PH Claim Modes (No Paid APIs, No Bank Registration):**
  1. **⚡ Instant GCash Receive QR (Default · ₱0 fee):** After winning, the receiver taps **Open GCash App** (`gcash://` on iOS / Android app intent) and follows a 3-step prompt to pull up their official *Receive Money via QR* with the winning ₱ amount for you to scan.
  2. **📩 Pre-Sent in GCash (₱0 fee):** Warm, personal surprise card (*"💌 A little surprise is waiting in GCash!"*) with a 1-tap **Open GCash** button—supports **Express Send** (already in wallet), **Send Ang Pao**, and **Send with a Clip** (shows quick Inbox claim steps).
  3. **🎟️ GCash e-Gift Link / Code:** Embed a real GCash e-gift voucher link & optional code (e.g., Gifted.PH, Giftaway, GiftlyPH) with 1-tap code copy and redemption link.
- **Zero-Backend QR Studio:**
  - All voucher details are compactly encoded & obfuscated inside the URL hash (`#v=...`) so casual glances don't spoil the rigged amount or code.
  - Pure-JS ISO/IEC 18004 QR code generator (no external dependencies) with optional secret passcode gate.
  - Export a **Printable Winter Christmas Gift Card PNG** or **Standalone QR PNG**, or test right away with **Preview Mobile Experience**.

## Quick Start (Local Preview)
Serve the folder locally with any static HTTP server (ES modules require HTTP rather than `file://`):

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765/` in your browser.

## Free Hosting (GitHub Pages)
Because this app has **zero build steps and zero backend**, it deploys directly from `main` / `/ (root)` on GitHub Pages (or Cloudflare Pages / Netlify Drop / Vercel).

Open the live URL, customize your gift, and click **Save Gift Card PNG** so mobile phones scan straight to the live HTTPS link.

## Run Verification Tests
Verifies ISO/IEC 18004 QR Reed-Solomon syndromes & round-trip decoding, payload codec obfuscation, randomized wheel slice order, and 300 simulated rigged spins:

```bash
node tests/verify-qr.mjs
```
