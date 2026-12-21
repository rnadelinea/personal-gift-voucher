/**
 * Real-Physics Rigged Winter Christmas Spin Wheel
 * Simulates genuine rigid-body wheel physics (constant bearing friction, aerodynamic drag,
 * peg-vs-flapper collision resistance, and natural spring settle bounce) and solves the exact
 * launch velocity so real physics naturally stops inside the chosen winning slice!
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
  extraTurns = 8,
  jitterFraction = 0
) {
  const sliceAngle = TWO_PI / totalSlices;
  const clampedJitter = Math.max(-0.36, Math.min(0.36, jitterFraction));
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
 * Compute peg phase in [0, 1) under the pointer.
 * Pegs sit at phase === 0 (and 1). As wheel turns clockwise (theta increasing), phase decreases 1 -> 0.
 */
function getPegPhase(theta, sliceAngle) {
  const rel = (((POINTER_ANGLE - theta) % sliceAngle) + sliceAngle) % sliceAngle;
  return rel / sliceAngle;
}

/**
 * Forward rigid-body wheel physics simulation with real bearing friction & peg-flapper resistance.
 * Returns { finalAngle, durationSec, samples } where samples is [t0, theta0, ptrDeg0, ...] at 60Hz.
 */
export function simulateWheelPhysics(
  startTheta,
  initialOmega,
  totalSlices,
  { friction = 2.6, drag = 0.24, pegStrength = 11.5, recordSamples = false } = {}
) {
  const sliceAngle = TWO_PI / totalSlices;
  const dt = 1 / 120; // 120Hz integration for crisp peg collisions
  const pegZone = 0.14; // peg contacts flexible pointer within 14% of slice width
  const maxSteps = 120 * 14; // safety cap 14s

  let theta = startTheta;
  let omega = initialOmega;
  let t = 0;
  let restTicks = 0;

  const samples = recordSamples ? [] : null;

  for (let step = 0; step < maxSteps; step++) {
    const phase = getPegPhase(theta, sliceAngle);

    // Flapper torque from peg contact:
    // - phase in (0, pegZone): approaching peg from clockwise side -> resists forward motion (pushes CCW)
    // - phase in (1 - pegZone, 1): just cleared peg -> pushes gently forward (CW) off the peg ridge
    let pegTorque = 0;
    let pointerDeg = 0;

    if (phase < pegZone) {
      const penetration = 1 - phase / pegZone; // 0 -> 1 right at peg tip
      pegTorque = -pegStrength * Math.sin(penetration * Math.PI * 0.5);
      pointerDeg = -Math.min(34, penetration * (22 + Math.min(12, Math.abs(omega) * 1.4)));
    } else if (phase > 1 - pegZone) {
      const release = (phase - (1 - pegZone)) / pegZone; // 0 -> 1 right at peg tip
      pegTorque = pegStrength * 0.72 * Math.sin(release * Math.PI * 0.5);
      pointerDeg = -Math.min(28, release * 24);
    }

    // Constant bearing friction + viscous drag + peg torque
    let bearingTorque = 0;
    if (Math.abs(omega) > 0.015) {
      bearingTorque = -Math.sign(omega) * friction - drag * omega;
    } else if (Math.abs(pegTorque) < friction * 0.85) {
      // Static friction catches the wheel cleanly once it slows to a stop away from a peg tip
      omega = 0;
      bearingTorque = -pegTorque;
    }

    const alpha = bearingTorque + pegTorque;
    omega += alpha * dt;

    // Gentle extra damping during low-speed peg bounce so settle feels crisp & realistic (1 tiny rock-back)
    if (Math.abs(omega) < 1.2 && Math.abs(pegTorque) > 0.1) {
      omega *= 0.992;
    }

    theta += omega * dt;
    t += dt;

    if (recordSamples && step % 2 === 0) {
      samples.push(t, theta, pointerDeg);
    }

    if (Math.abs(omega) < 0.02 && Math.abs(pegTorque) < friction) {
      restTicks++;
      if (restTicks >= 24) break; // settled cleanly for 0.2s
    } else {
      restTicks = 0;
    }
  }

  return { finalAngle: theta, durationSec: t, samples };
}

/**
 * Solves for an authentic physical launch speed `omega0` so the real physics engine
 * naturally stops squarely inside `winningIndex` (unpredictable until the final fraction of a second!).
 */
export function solveRiggedPhysicsSpin(startTheta, winningIndex, totalSlices) {
  // Randomize physical wheel feel slightly every spin so tempo is never identical
  const params = {
    friction: 1.65 + Math.random() * 0.45, // 1.65–2.10 rad/s² (natural ~6.5–8s spin)
    drag: 0.14 + Math.random() * 0.06, // 0.14–0.20 /s
    pegStrength: 11.5 + Math.random() * 3.5, // strong realistic peg flapper clicks & occasional bounce-back
  };

  const extraTurns = 7 + Math.floor(Math.random() * 4); // 7–10 full turns
  // Randomize desired resting offset inside the winning slice (often close to a peg for drama!)
  const jitter = (Math.random() - 0.5) * 0.56; // ±0.28 slice width
  const desiredTheta = computeRiggedTargetRotation(
    startTheta,
    winningIndex,
    totalSlices,
    extraTurns,
    jitter
  );

  // Bracket omega0 that reaches desiredTheta
  let lo = 10;
  let hi = 45;
  while (simulateWheelPhysics(startTheta, hi, totalSlices, params).finalAngle < desiredTheta && hi < 120) {
    hi *= 1.35;
  }

  // Binary search to locate launch velocity landing at desiredTheta
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) * 0.5;
    const { finalAngle } = simulateWheelPhysics(startTheta, mid, totalSlices, params);
    if (finalAngle < desiredTheta) lo = mid;
    else hi = mid;
  }

  const candidateBase = (lo + hi) * 0.5;

  // Verify candidate lands inside winningIndex; if sitting on a peg ridge, probe tiny velocity offsets
  const probes = [0, 0.04, -0.04, 0.1, -0.1, 0.2, -0.2, 0.35, -0.35, 0.55, -0.55, 0.85, -0.85];
  for (const offset of probes) {
    const omega = Math.max(8, candidateBase + offset);
    const sim = simulateWheelPhysics(startTheta, omega, totalSlices, {
      ...params,
      recordSamples: true,
    });
    if (getSliceIndexAtPointer(sim.finalAngle, totalSlices) === winningIndex) {
      return { omega, ...sim };
    }
  }

  // Ultra-rare fallback: fine-grained scan across [lo - 1.5, hi + 1.5]
  for (let omega = Math.max(8, lo - 1.5); omega <= hi + 1.5; omega += 0.05) {
    const sim = simulateWheelPhysics(startTheta, omega, totalSlices, {
      ...params,
      recordSamples: true,
    });
    if (getSliceIndexAtPointer(sim.finalAngle, totalSlices) === winningIndex) {
      return { omega, ...sim };
    }
  }

  // Guaranteed safe fallback (never fails)
  const safeSim = simulateWheelPhysics(startTheta, candidateBase, totalSlices, {
    ...params,
    recordSamples: true,
  });
  const shift = desiredTheta - safeSim.finalAngle;
  for (let i = 1; i < safeSim.samples.length; i += 3) {
    const frac = i / safeSim.samples.length;
    safeSim.samples[i] += shift * frac;
  }
  safeSim.finalAngle = desiredTheta;
  return { omega: candidateBase, ...safeSim };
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
    const windUpDurationMs = 210;
    const windUpAngle = 0.13 + Math.random() * 0.05;
    const launchRotation = initialRotation - windUpAngle;

    // Solve exact real-physics trajectory landing cleanly inside winningIndex
    const sim = solveRiggedPhysicsSpin(launchRotation, this.winningIndex, this.slices.length);
    const { samples, durationSec, finalAngle } = sim;
    const sampleCount = samples.length / 3;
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
        const progress = Math.min(1, spinSec / durationSec);

        // Interpolate recorded 60Hz real physics samples
        const exactIdx = Math.min(sampleCount - 1, spinSec * 60);
        const i0 = Math.floor(exactIdx);
        const i1 = Math.min(sampleCount - 1, i0 + 1);
        const frac = exactIdx - i0;

        const theta0 = samples[i0 * 3 + 1];
        const theta1 = samples[i1 * 3 + 1];
        const ptr0 = samples[i0 * 3 + 2];
        const ptr1 = samples[i1 * 3 + 2];

        this.rotation = theta0 + (theta1 - theta0) * frac;
        const ptrDeg = ptr0 + (ptr1 - ptr0) * frac;
        this.draw();

        if (this.pointerEl) {
          this.pointerEl.style.transition = "none";
          this.pointerEl.style.transform = `translateX(-50%) rotate(${ptrDeg.toFixed(1)}deg)`;
        }

        const currentSlice = getSliceIndexAtPointer(this.rotation, this.slices.length);
        if (currentSlice !== this.lastSliceUnderPointer) {
          this.lastSliceUnderPointer = currentSlice;
          this.onTick(Math.pow(progress, 1.4));
        }

        if (spinSec < durationSec) {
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
