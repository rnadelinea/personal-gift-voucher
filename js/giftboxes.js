/**
 * Rigged Frozen Christmas Gift Box Mini-Game
 * Whichever frosted gift box the recipient taps always reveals the rigged gift amount,
 * then gently unveils decoy amounts inside the other 5 boxes.
 */

import { formatPhp } from "./wheel.js";

export function renderGiftBoxes(container, statusEl, { winningAmount, decoys, onBoxTap, onRevealDone }) {
  container.innerHTML = "";
  const totalBoxes = 6;
  let picked = false;

  // Prepare 5 decoy amounts for the unpicked boxes
  const decoyPool = [];
  const filteredDecoys = (decoys || []).filter((n) => Number(n) !== Number(winningAmount));
  const fallbackDecoys = [50, 100, 200, 1000, 1500, 250, 2000].filter(
    (n) => n !== Number(winningAmount)
  );
  const source = filteredDecoys.length >= 5 ? filteredDecoys : [...filteredDecoys, ...fallbackDecoys];
  for (let i = 0; i < totalBoxes - 1; i++) {
    decoyPool.push(source[i % source.length]);
  }

  const icons = ["🎁", "🎀", "🎁", "❄️", "🎁", "🎀"];
  const buttons = [];

  for (let i = 0; i < totalBoxes; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gift-box-btn";
    btn.setAttribute("aria-label", `Christmas gift box ${i + 1}`);
    btn.innerHTML = `
      <span class="gift-ribbon-v" aria-hidden="true"></span>
      <span class="gift-ribbon-h" aria-hidden="true"></span>
      <span class="gift-icon">${icons[i]}</span>
      <span class="gift-label">Gift #${i + 1}</span>
    `;

    btn.addEventListener("click", () => {
      if (picked) return;
      picked = true;
      onBoxTap?.();

      buttons.forEach((b) => (b.disabled = true));
      btn.classList.add("shaking");
      statusEl.textContent = "Unwrapping your winter gift... ❄️";

      setTimeout(() => {
        btn.classList.remove("shaking");
        btn.classList.add("revealed-win");
        btn.innerHTML = `
          <span class="box-prize-value">${formatPhp(winningAmount)}</span>
          <span class="box-prize-tag">✨ YOURS!</span>
        `;
        statusEl.textContent = `Woohoo! You unwrapped ${formatPhp(winningAmount)}! 🎉`;

        // Reveal the other boxes softly so it feels like a genuine lucky draw
        let decoyIdx = 0;
        buttons.forEach((other) => {
          if (other === btn) return;
          const val = decoyPool[decoyIdx++];
          setTimeout(() => {
            other.classList.add("revealed-decoy");
            other.innerHTML = `
              <span class="box-prize-value">${formatPhp(val)}</span>
              <span class="box-prize-tag">❄️</span>
            `;
          }, 260 + decoyIdx * 90);
        });

        setTimeout(() => {
          onRevealDone?.(winningAmount);
        }, 1250);
      }, 620);
    });

    buttons.push(btn);
    container.appendChild(btn);
  }
}
