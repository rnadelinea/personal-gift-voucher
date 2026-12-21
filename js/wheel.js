/**
 * Smooth Gradual-Deceleration Rigged Winter Christmas Spin Wheel
 * Launches briskly and decelerates smoothly and gradually from start to finish
 * (no sudden braking or jerky stalls), already visibly slow 2+ sections before stopping,
 * with live peg-driven pointer deflection and 100% rigged landing accuracy.
 */

const TWO_PI = Math.PI * 2;
const POINTER_ANGLE = -Math.PI / 2; // 12 o'clock top pointer

/**
 * Pure helper to compute exact target angle (in radians) so slice `targetIndex`
 * sits under the top pointer (`-PI / 2`).
 */
export function computeRiggedTargetRotation(
  currentRotation,
  targetIndex,
  totalSlices,
  extraTurns = 6,
  jitterFraction = 0
) {
  const sliceAngle = TWO_PI / totalSlices;
  const clampedJitter = Math.max(-0.43, Math.min(0.43, jitterFraction));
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
 * Peg phase in [0, 1) under the pointer. Pegs sit at 0 / 1.
 */
function getPegPhase(theta, sliceAngle) {
  const rel = (((POINTER_ANGLE - theta) % sliceAngle) + sliceAngle) % sliceAngle;
  return rel / sliceAngle;
}

/**
 * Computes live pointer deflection angle (degrees) directly from peg proximity.
 */
function computePointerDeflection(theta, sliceAngle, speedFactor) {
  const phase = getPegPhase(theta, sliceAngle);
  const pegZone = 0.14;
  if (phase < pegZone) {
    const pen = 1 - phase / pegZone;
    return -Math.min(30, pen * (18 + speedFactor * 12));
  }
  if (phase > 1 - pegZone) {
    const rel = (phase - (1 - pegZone)) / pegZone;
    return -Math.min(24, rel * 20);
  }
  return 0;
}

/**
 * Builds a silky-smooth, completely gradual spin trajectory that always lands
 * cleanly inside `winningIndex` with randomized speed/turns and gradual slowdown
 * already obvious 2–3 sections before stopping.
 */
export function solveRiggedPhysicsSpin(startTheta, winningIndex, totalSlices) {
  const extraTurns = 6 + Math.floor(Math.random() * 3); // 6–8 full turns
  const durationSec = 8.8 + Math.random() * 1.4; // 8.8s–10.2s smooth gradual deceleration
  const power = 2.75 + Math.random() * 0.35; // 2.75–3.10: completely smooth, gradual slowdown

  // Thrilling near-miss finish:
  // - 75% chance: barely slips over the entering peg (+0.35..+0.42 = just 8%–15% inside WIN!)
  //   so it creeps slowly across slice -2 & -1 and crosses into WIN only in the final ~0.8s!
  // - 25% chance: glides almost all the way across WIN and stops right before the next peg (-0.34..-0.41)!
  const jitter =
    Math.random() < 0.75
      ? 0.35 + Math.random() * 0.07
      : -(0.34 + Math.random() * 0.07);

  const finalAngle = computeRiggedTargetRotation(
    startTheta,
    winningIndex,
    totalSlices,
    extraTurns,
    jitter
  );
  const totalDelta = finalAngle - startTheta;
  const sliceAngle = TWO_PI / totalSlices;

  // Pre-sample at 60Hz for consistent timing & testability
  const totalFrames = Math.ceil(durationSec * 60);
  const samples = [];
  for (let i = 0; i <= totalFrames; i++) {
    const t = Math.min(durationSec, i / 60);
    const u = t / durationSec;
    const eased = 1 - Math.pow(1 - u, power);
    const theta = startTheta + totalDelta * eased;
    const speedFactor = Math.pow(1 - u, power - 1);
    const ptrDeg = computePointerDeflection(theta, sliceAngle, speedFactor);
    samples.push(t, theta, ptrDeg);
  }

  return { finalAngle, durationSec, samples, power, extraTurns };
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
    this.rotation = Math.random() * TWO_PI;
    this.isSpinning = false;
    this.highlightWinner = false;
    this.lastSliceUnderPointer = getSliceIndexAtPointer(this.rotation, this.slices.length);
    if (this.pointerEl) {
      this.pointerEl.style.transform = "translateX(-50%) rotate(0deg)";
    }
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

    const initialRotation = this.rotation;
    const windUpDurationMs = 180;
    const windUpAngle = 0.11 + Math.random() * 0.04;
    const launchRotation = initialRotation - windUpAngle;

    const sim = solveRiggedPhysicsSpin(launchRotation, this.winningIndex, this.slices.length);
    const { durationSec, finalAngle, power } = sim;
    const totalDelta = finalAngle - launchRotation;
    const sliceAngle = TWO_PI / this.slices.length;
    const startTime = performance.now();

    return new Promise((resolve) => {
      const frame = (now) => {
        const elapsedMs = now - startTime;

        if (elapsedMs < windUpDurationMs) {
          const wt = elapsedMs / windUpDurationMs;
          this.rotation = initialRotation - windUpAngle * Math.sin((wt * Math.PI) / 2);
          this.draw();
          requestAnimationFrame(frame);
          return;
        }

        const spinSec = (elapsedMs - windUpDurationMs) / 1000;
        const u = Math.min(1, spinSec / durationSec);
        const eased = 1 - Math.pow(1 - u, power);
        this.rotation = launchRotation + totalDelta * eased;
        this.draw();

        if (this.pointerEl) {
          const speedFactor = Math.pow(1 - u, power - 1);
          const ptrDeg = computePointerDeflection(this.rotation, sliceAngle, speedFactor);
          this.pointerEl.style.transition = "none";
          this.pointerEl.style.transform = `translateX(-50%) rotate(${ptrDeg.toFixed(1)}deg)`;
        }

        const currentSlice = getSliceIndexAtPointer(this.rotation, this.slices.length);
        if (currentSlice !== this.lastSliceUnderPointer) {
          this.lastSliceUnderPointer = currentSlice;
          this.onTick(Math.pow(u, 1.3));
        }

        if (u < 1) {
          requestAnimationFrame(frame);
        } else {
          this.rotation = finalAngle;
          this.highlightWinner = true;
          if (this.pointerEl) {
            this.pointerEl.style.transition = "transform 0.14s ease-out";
            this.pointerEl.style.transform = "translateX(-50%) rotate(0deg)";
          }
          this.draw();
          this.isSpinning = false;
          resolve(this.slices[this.winningIndex]);
        }
      };

      requestAnimationFrame(frame);
    });
  }
}
