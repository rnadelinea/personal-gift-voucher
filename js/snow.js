/**
 * Ambient Snowfall & Winter Celebration Confetti Engine
 * Renders gentle layered snowflakes and festive icy-blue/white bursts.
 */

export function initSnowfall(canvas) {
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let flakes = [];
  let rafId = null;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(85, Math.max(38, Math.floor((width * height) / 14000)));
    while (flakes.length < targetCount) {
      flakes.push(makeFlake(true));
    }
    if (flakes.length > targetCount) {
      flakes.length = targetCount;
    }
  }

  function makeFlake(randomY = false) {
    const layer = Math.random(); // 0 = far, 1 = near
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -12,
      r: 1.4 + layer * 3.4,
      speedY: 0.45 + layer * 1.15,
      driftAmp: 0.25 + layer * 0.65,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.008 + Math.random() * 0.014,
      alpha: 0.42 + layer * 0.5,
      isCrystal: layer > 0.78 && Math.random() > 0.55,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 0.015,
    };
  }

  function drawCrystal(x, y, r, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 1.1;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 1.5, 0);
      ctx.lineTo(r * 1.5, 0);
      ctx.stroke();
      ctx.rotate(Math.PI / 3);
    }
    ctx.restore();
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.driftPhase += f.driftSpeed;
      f.y += f.speedY;
      f.x += Math.sin(f.driftPhase) * f.driftAmp;
      f.rot += f.rotSpeed;

      if (f.y > height + 16) {
        flakes[i] = makeFlake(false);
        continue;
      }
      if (f.x < -16) f.x = width + 16;
      if (f.x > width + 16) f.x = -16;

      if (f.isCrystal) {
        drawCrystal(f.x, f.y, f.r, f.rot, f.alpha);
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.fill();
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  window.addEventListener("resize", resize);
  resize();
  tick();

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
  };
}

export function createConfettiEngine(canvas) {
  const ctx = canvas.getContext("2d");
  const palette = ["#ffffff", "#aee2ff", "#64b5f6", "#2f7ec4", "#d9f2ff", "#007dfe"];
  let particles = [];
  let running = false;
  let width = 0;
  let height = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resize);
  resize();

  function burst(count = 110) {
    resize();
    const originX = width * 0.5;
    const originY = height * 0.42;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 10;
      particles.push({
        x: originX + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.5,
        size: 5 + Math.random() * 6,
        color: palette[Math.floor(Math.random() * palette.length)],
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.22,
        shape: Math.random() > 0.35 ? "rect" : "circle",
        life: 1,
        decay: 0.008 + Math.random() * 0.009,
      });
    }

    if (!running) {
      running = true;
      requestAnimationFrame(loop);
    }
  }

  function loop() {
    ctx.clearRect(0, 0, width, height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22; // gentle gravity
      p.vx *= 0.985;
      p.rot += p.rotSpeed;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > height + 30) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "rect") {
        ctx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      requestAnimationFrame(loop);
    } else {
      running = false;
      ctx.clearRect(0, 0, width, height);
    }
  }

  return { burst };
}
