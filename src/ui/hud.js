export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export class HUDController {
  constructor() {
    this.elScore = document.getElementById("hud-score");
    this.elBest = document.getElementById("hud-best");
    this.elTime = document.getElementById("hud-time");
    this.elStars = document.getElementById("hud-stars");
    this.elStressPct = document.getElementById("hud-stress-pct");
    this.elStressFill = document.getElementById("hud-stress-fill");
    this.elPhase = document.getElementById("hud-phase");
    this.elMood = document.getElementById("hud-mood");
    this.elDrinkStatus = document.getElementById("hud-drink-status");
    this.elDodgeCount = document.getElementById("hud-dodge-count");
    this.elSeedText = document.getElementById("hud-seed-text");
    this.elStartBest = document.getElementById("start-best-label");
    this.elSeedInput = document.getElementById("seed-input");
    this.elWifiOverlay = document.getElementById("wifi-overlay");
    this.elLoungeBanner = document.getElementById("lounge-banner");
    this.elManagerCameo = document.getElementById("manager-cameo");
    this.elManagerQuote = document.getElementById("manager-quote-text");
    this.elSpeechBubble = document.getElementById("speech-bubble");
    this.elToast = document.getElementById("toast");

    this.startOverlay = document.getElementById("start-overlay");
    this.pauseOverlay = document.getElementById("pause-overlay");
    this.pauseSeedLabel = document.getElementById("pause-seed-label");

    this.toastTimer = null;
    this.cameoTimer = null;
  }

  showToast(msg) {
    if (!this.elToast) return;
    this.elToast.textContent = String(msg || "");
    this.elToast.classList.add("visible");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.elToast?.classList.remove("visible"), 1900);
  }

  async copyToClipboard(text, confirmMsg) {
    const safeText = String(text || "");
    try {
      await navigator.clipboard.writeText(safeText);
      this.showToast(confirmMsg);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = safeText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      this.showToast(confirmMsg);
    }
  }

  setSeedField(seed) {
    if (this.elSeedInput) this.elSeedInput.value = seed;
    if (this.elSeedText) this.elSeedText.textContent = seed;
  }

  getSeedInputValue() {
    return this.elSeedInput ? this.elSeedInput.value : "";
  }

  setHighScore(best) {
    if (this.elBest) this.elBest.textContent = String(best);
    if (this.elStartBest) this.elStartBest.textContent = `High Score: ${best}`;
  }

  setWifiLag(active) {
    document.body.classList.toggle("wifi-lag", Boolean(active));
    this.elWifiOverlay?.classList.toggle("active", Boolean(active));
  }

  setLoungeActive(active) {
    this.elLoungeBanner?.classList.toggle("active", Boolean(active));
  }

  showSpeechBubble(text) {
    if (!this.elSpeechBubble) return;
    this.elSpeechBubble.textContent = String(text || "");
    this.elSpeechBubble.classList.add("visible");
  }

  hideSpeechBubble() {
    this.elSpeechBubble?.classList.remove("visible");
  }

  positionSpeechBubble(screenX, screenY) {
    if (!this.elSpeechBubble) return;
    this.elSpeechBubble.style.left = `${screenX}px`;
    this.elSpeechBubble.style.top = `${screenY}px`;
  }

  triggerManagerCameo(quoteText) {
    if (!this.elManagerCameo || !this.elManagerQuote) return;
    this.elManagerQuote.textContent = String(quoteText || "Got a sec?");
    const leftSide = Math.random() < 0.5;
    this.elManagerCameo.classList.remove("show-right", "show-left", "left-side");
    if (leftSide) {
      this.elManagerCameo.classList.add("left-side");
      requestAnimationFrame(() => this.elManagerCameo?.classList.add("show-left"));
    } else {
      requestAnimationFrame(() => this.elManagerCameo?.classList.add("show-right"));
    }
    clearTimeout(this.cameoTimer);
    this.cameoTimer = setTimeout(() => {
      this.elManagerCameo?.classList.remove("show-right", "show-left");
    }, 2400);
  }

  showStartOverlay() {
    this.startOverlay?.classList.remove("hidden");
    this.pauseOverlay?.classList.add("hidden");
  }

  hideStartAndPause() {
    this.startOverlay?.classList.add("hidden");
    this.pauseOverlay?.classList.add("hidden");
  }

  showPauseOverlay(seed) {
    if (this.pauseSeedLabel) this.pauseSeedLabel.textContent = seed;
    this.pauseOverlay?.classList.remove("hidden");
  }

  hidePauseOverlay() {
    this.pauseOverlay?.classList.add("hidden");
  }

  update(state, phaseName) {
    if (this.elScore) this.elScore.textContent = String(Math.floor(state.score));
    if (this.elBest) this.elBest.textContent = String(state.highScore);
    if (this.elTime) this.elTime.textContent = formatTime(state.elapsed);
    if (this.elPhase && phaseName) this.elPhase.textContent = phaseName;

    const filledStars = Math.min(5, Math.max(0, Math.round(state.wantedStars)));
    if (this.elStars) this.elStars.textContent = "★".repeat(filledStars) + "☆".repeat(5 - filledStars);

    const s = Math.min(100, Math.max(0, Math.round(state.stress)));
    if (this.elStressPct) this.elStressPct.textContent = `${s}%`;
    if (this.elStressFill) this.elStressFill.style.width = `${s}%`;

    let mood = "chill";
    if (this.elMood) {
      this.elMood.classList.remove("sweating", "panic");
      if (s < 40) {
        this.elMood.textContent = "CHILL";
        mood = "chill";
      } else if (s < 75) {
        this.elMood.textContent = "SWEATING";
        this.elMood.classList.add("sweating");
        mood = "sweating";
      } else {
        this.elMood.textContent = "PANIC";
        this.elMood.classList.add("panic");
        mood = "panic";
      }
    }

    if (this.elDrinkStatus) {
      if (state.drinkEffect) {
        const left = state.drinkEffect.timer.toFixed(1);
        if (state.drinkEffect.type === "coffee") {
          this.elDrinkStatus.textContent = `COFFEE BOOST (${left}s)`;
          this.elDrinkStatus.style.color = "#fbbf24";
        } else if (state.drinkEffect.type === "chai") {
          this.elDrinkStatus.textContent = `CHAI CALM (${left}s)`;
          this.elDrinkStatus.style.color = "#34d399";
        } else {
          this.elDrinkStatus.textContent = `DECAF SLUMP (${left}s)`;
          this.elDrinkStatus.style.color = "#94a3b8";
        }
      } else {
        this.elDrinkStatus.textContent = "";
      }
    }

    if (this.elDodgeCount) this.elDodgeCount.textContent = `Dodges: ${state.dodges}`;
    if (this.elSeedText) this.elSeedText.textContent = state.seed;

    return mood;
  }
}