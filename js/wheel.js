/**
 * Rigged Winter Christmas Spin Wheel
 * Features randomized burst speed, wind-up anticipation, nail-biting slow crawl finish,
 * near-miss edge bias, winning slice frost highlight, and 100% rigged landing accuracy.
 */

const TWO_PI = Math.PI * 2;
const POINTER_ANGLE = -Math.PI / 2; // 12 o'clock top pointer

/**
 * Pure helper to compute exact final wheel rotation (in radians) so slice `targetIndex`
 * lands squarely under the top pointer (`-PI / 2`).
 */
export function computeRiggedTargetRotation(
  currentRotation,
  targetIndex,
  totalSlices,
  extraTurns = 10,
  jitterFraction = 0
) {
  const sliceAngle = TWO_PI / totalSlices;
  const clampedJitter = Math.max(-0.38, Math.min(0.38, jitterFraction));
  const desiredMod =
    (((POINTER_ANGLE - (targetIndex + 0.5 + clampedJitter) * sliceAngle) % TWO_PI) + TWO_PI) %
    TWO_PI;
  const currentMod = ((currentRotation % TWO_PI) + TWO_PI) % TWO_PI;
  let delta = desiredMod - currentMod;
  if (delta <= 0) delta += TWO_PI;
  return currentRotation + extraTurns * TWO_PI + delta;
}

/**
 * Pure helper to determine which slice index is currently under the top pointer.
 */
export function getSliceIndexAtPointer(rotation, totalSlices) {
  const sliceAngle = TWO_PI / totalSlices;
  const relative = (((POINTER_ANGLE - rotation) % TWO_PI) + TWO_PI) % TWO_PI;
  return Math.floor(relative / sliceAngle) % totalSlices;
}

/**
 * Generates a randomized, ultra-suspenseful spin profile:
 * - Variable full turns (9–13) & longer duration (9.2s–11.4s)
 * - Sustained deceleration (`power` 2.65–3.15) so the wheel stays moving past neighboring
 *   prizes until the final ~1.2 seconds (never obvious where it will land!)
 * - Strong near-miss edge bias: either barely tips past the entering peg into the winning
 *   slice at the last moment, or creeps right up to the exiting peg before stopping.
 */
export function createThrillingSpinProfile() {
  const extraTurns = 9 + Math.floor(Math.random() * 5); // 9 to 13 full rotations
  const duration = 9200 + Math.random() * 2200; // 9.2s to 11.4s long suspense crawl
  const windUpDuration = 260; // tactile pull-back before launch
  const windUpAngle = 0.14 + Math.random() * 0.06; // ~8°–11.5° pull-back
  const mainPower = 2.65 + Math.random() * 0.5; // 2.65–3.15 keeps late-stage motion alive
  const tailWeight = 0.18 + Math.random() * 0.07; // 18%–25% creeping slow-finish blend

  // 80% chance of nail-biting near-miss right next to a peg
  // +jitter = barely crossed entering peg (hovers on previous decoy until very end!)
  // -jitter = creeps almost into the next decoy before halting!
  let jitter;
  const roll = Math.random();
  if (roll < 0.5) {
    jitter = 0.27 + Math.random() * 0.1; // +0.27..+0.37 (last-second tip into winner)
  } else if (roll < 0.85) {
    jitter = -(0.25 + Math.random() * 0.11); // -0.25..-0.36 (almost tips into next slice)
  } else {
    jitter = (Math.random() - 0.5) * 0.32;
  }

  return {
    extraTurns,
    duration,
    windUpDuration,
    windUpAngle,
    mainPower,
    tailWeight,
    jitter,
  };
}

export function formatPhp(amount) {
  return `₱${Number(amount).toLocaleString("en-PH")}`;
}

export class WinterWheel {
  constructor(canvas, { onTick, pointerEl } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onTick = onTick || (() => {});
    this.pointerEl = pointerEl || null;

    this.slices = [];
    this.winningIndex = 0;
    this.rotation = 0;
    this.isSpinning = false;
    this.highlightWinner = false;
    this.lastSliceUnderPointer = -1;
  }

  configure(slices, winningIndex) {
    this.slices = slices;
    this.winningIndex = winningIndex;
    this.rotation = Math.random() * TWO_PI; // fresh starting orientation each session
    this.isSpinning = false;
    this.highlightWinner = false;
    this.lastSliceUnderPointer = getSliceIndexAtPointer(this.rotation, this.slices.length);
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    const size = this.canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 14;
    const count = this.slices.length;
    if (!count) return;

    const sliceAngle = TWO_PI / count;
    ctx.clearRect(0, 0, size, size);

    // Alternating Baby Blue & Crisp Snow White Winter Palette
    const styles = [
      { bg: "#ffffff", text: "#16446e", sub: "#64b5f6" },
      { bg: "#bce4ff", text: "#143f66", sub: "#ffffff" },
      { bg: "#e8f6ff", text: "#16446e", sub: "#52a8ee" },
      { bg: "#92d0ff", text: "#103557", sub: "#ffffff" },
    ];

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation);

    for (let i = 0; i < count; i++) {
      const start = i * sliceAngle;
      const end = start + sliceAngle;
      const isWinnerGlow = this.highlightWinner && i === this.winningIndex;
      const palette = isWinnerGlow
        ? { bg: "#2f7ec4", text: "#ffffff", sub: "#d8f1ff" }
        : styles[i % styles.length];

      // Slice Wedge
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = palette.bg;
      ctx.fill();

      // Crisp white frost divider line
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = isWinnerGlow ? 5 : 3;
      ctx.stroke();

      // Label + Snowflake Accent
      ctx.save();
      ctx.rotate(start + sliceAngle / 2);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";

      const label = formatPhp(this.slices[i]);
      const fontSize = label.length > 6 ? 25 : 30;
      ctx.font = `800 ${fontSize}px Outfit, -apple-system, sans-serif`;
      ctx.fillStyle = palette.text;
      ctx.fillText(label, radius - 34, 0);

      // Tiny snowflake near rim
      ctx.font = "600 16px Outfit, sans-serif";
      ctx.fillStyle = palette.sub;
      ctx.fillText(isWinnerGlow ? "✦" : "❄", radius - 12, 0);

      ctx.restore();
    }

    // Outer Frost Rim & Peg Dots
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TWO_PI);
    ctx.strokeStyle = "#64b5f6";
    ctx.lineWidth = 5;
    ctx.stroke();

    for (let i = 0; i < count; i++) {
      const pegAngle = i * sliceAngle;
      const px = Math.cos(pegAngle) * (radius - 2);
      const py = Math.sin(pegAngle) * (radius - 2);
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, TWO_PI);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#2f7ec4";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }

  spin() {
    if (this.isSpinning || !this.slices.length) {
      return Promise.resolve(null);
    }

    this.isSpinning = true;
    this.highlightWinner = false;

    const profile = createThrillingSpinProfile();
    const initialRotation = this.rotation;
    const launchRotation = initialRotation - profile.windUpAngle;
    const targetRotation = computeRiggedTargetRotation(
      launchRotation,
      this.winningIndex,
      this.slices.length,
      profile.extraTurns,
      profile.jitter
    );
    const totalDelta = targetRotation - launchRotation;
    const startTime = performance.now();

    // Monotonic C1 easing: brisk initial burst + long, nail-biting slow crawl right up to t = 1
    const easeThrilling = (t) => {
      const fastPart = 1 - Math.pow(1 - t, profile.mainPower);
      const slowCrawl = 1 - Math.pow(1 - t, 1.85);
      return (1 - profile.tailWeight) * fastPart + profile.tailWeight * slowCrawl;
    };

    return new Promise((resolve) => {
      const frame = (now) => {
        const elapsed = now - startTime;

        if (elapsed < profile.windUpDuration) {
          // Phase 1: Tactile pull-back anticipation
          const wt = elapsed / profile.windUpDuration;
          const pullEase = Math.sin((wt * Math.PI) / 2);
          this.rotation = initialRotation - profile.windUpAngle * pullEase;
          this.draw();
          requestAnimationFrame(frame);
          return;
        }

        // Phase 2: Main launch & suspenseful creeping slow-down
        const spinElapsed = elapsed - profile.windUpDuration;
        const progress = Math.min(1, spinElapsed / profile.duration);
        this.rotation = launchRotation + totalDelta * easeThrilling(progress);
        this.draw();

        const currentSlice = getSliceIndexAtPointer(this.rotation, this.slices.length);
        if (currentSlice !== this.lastSliceUnderPointer) {
          this.lastSliceUnderPointer = currentSlice;
          // Higher slowness near the end -> deeper peg click & stronger pointer flex
          const slowness = Math.pow(progress, 1.5);
          this.onTick(slowness);
          if (this.pointerEl) {
            const kickDeg = -(16 + Math.round(slowness * 14));
            const snapMs = Math.round(55 + slowness * 95);
            this.pointerEl.style.transform = `translateX(-50%) rotate(${kickDeg}deg)`;
            clearTimeout(this._ptrTimer);
            this._ptrTimer = setTimeout(() => {
              this.pointerEl.style.transform = "translateX(-50%) rotate(0deg)";
            }, snapMs);
          }
        }

        if (progress < 1) {
          requestAnimationFrame(frame);
        } else {
          this.rotation = targetRotation;
          this.highlightWinner = true;
          this.draw();
          this.isSpinning = false;
          resolve(this.slices[this.winningIndex]);
        }
      };

      requestAnimationFrame(frame);
    });
  }
}
