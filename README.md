# ❄️ Snowfall Gift — Winter Christmas GCash PH Lucky Voucher

A personal, zero-backend **Winter / Snowy Christmas** gift voucher web app (Baby Blue & Snow White theme) with **rigged lucky draw mini-games**, printable **mobile QR gift cards**, and **GCash PH claim flows**.

## Features
- **Winter Christmas Theme:** Live falling snow canvas, frosted-glass ice cards, baby blue & snow white palette, and built-in Web Audio winter chimes & fanfare.
- **2 Rigged Lucky Draw Mini-Games:**
  - **🎡 Winter Spin Wheel:** Smooth 8-slice prize wheel with realistic tick sounds that **always** lands cleanly on your chosen ₱ gift amount.
  - **🎁 Frozen Gift Boxes:** 6 frosted holiday gift boxes—whichever box they tap opens to reveal your chosen ₱ gift amount, then unveils decoy prizes in the remaining boxes.
- **3 GCash PH Claim Modes (No Paid APIs, No Bank Registration):**
  1. **GCash e-Gift Voucher Link / Code (Recommended for automated self-claim):** Paste a real GCash e-gift voucher link & code (e.g., Gifted.PH, Giftaway, GiftlyPH). The winner taps **Claim to GCash** directly after winning.
  2. **Pre-Sent in GCash Inbox (₱0 fee):** Send your gift inside GCash via **Send with a Clip** or **Send Ang Pao**, and the winning screen guides them to open **GCash → Inbox → Claim Money**.
  3. **Instant Claim Ticket (₱0 fee, full surprise):** Winner enters their `09XX` GCash number to generate a claim ticket and 1-tap SMS/Copy message so you send via Express Send live.
- **Zero-Backend QR Studio:** All voucher settings are compactly encoded in the URL hash (`#v=...`) with light obfuscation so casual glances don't spoil the rigged amount or voucher code. Export either a **standalone QR PNG** or a **printable Winter Christmas Gift Card PNG**.

## Quick Start (Local Preview)
Serve the folder locally with any static server (ES modules require HTTP rather than `file://`):

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Free Hosting (So Mobile Phones Can Scan Your QR Code)
Because this app has **zero build steps and zero backend**, you can host it free in ~1 minute:
- **GitHub Pages:** Push this repo to GitHub → *Settings → Pages → Deploy from branch (`main` / root)*.
- **Cloudflare Pages / Netlify Drop / Vercel:** Drag-and-drop or connect this repo with no build command (`/` as output directory).

Once deployed, open your live URL, create your voucher, and click **Save Gift Card PNG** (or paste your live URL into *Optional → Public Base URL* if generating from localhost).

## Run Verification Tests
```bash
node tests/verify-qr.mjs
```
