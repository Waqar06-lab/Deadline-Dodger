const REASON_MAP = {
  bug: { label: "Fatal Bug Collision", sev: "CRITICAL (P0)" },
  ping: { label: "Notification Flood (@channel)", sev: "HIGH (P1)" },
  meeting: { label: "Double-Booked Meeting Ambush", sev: "CRITICAL (P0)" },
  quick_sync: { label: "Unscheduled 'Quick Sync'", sev: "EXISTENTIAL (P0)" },
  reply_copy: { label: "Reply-All Chain Reaction", sev: "HIGH (P1)" }
};

const ROAST_LINES = [
  "Marked the outage 'works on my machine' and closed the laptop.",
  "HR recommends touching grass before Monday's 8:30 AM standup.",
  "Tried to mute a real-life manager during a hallway sync.",
  "Replied-all to the entire company with 'Thanks!' and triggered chaos.",
  "Replaced sleep with espresso and still missed the sprint demo."
];

function formatTimePrecise(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, "0");
  return `${String(m).padStart(2, "0")}:${s}`;
}

export class HRTicketController {
  constructor(sound, hud) {
    this.sound = sound;
    this.hud = hud;
    this.deployOverlay = document.getElementById("deploy-overlay");
    this.gameoverOverlay = document.getElementById("gameover-overlay");
    this.deployStatus = document.getElementById("deploy-status-text");
    this.deployFill = document.getElementById("deploy-fill");
    this.deploySub = document.getElementById("deploy-subtext");

    this.elTicketId = document.getElementById("ticket-id");
    this.elSeverity = document.getElementById("ticket-severity");
    this.elReason = document.getElementById("ticket-reason");
    this.elTime = document.getElementById("ticket-time");
    this.elScore = document.getElementById("ticket-score");
    this.elSeed = document.getElementById("ticket-seed");
    this.elRoast = document.getElementById("ticket-roast");

    this.latestText = "";
    this.deployInterval = null;
    this.rollbackTimer = null;
    this.ticketTimer = null;
  }

  hideAll() {
    clearInterval(this.deployInterval);
    clearTimeout(this.rollbackTimer);
    clearTimeout(this.ticketTimer);
    this.deployOverlay?.classList.add("hidden");
    this.gameoverOverlay?.classList.add("hidden");
  }

  triggerEndSequence(summary, onCameraShake) {
    this.hud.setWifiLag(false);
    this.hud.setLoungeActive(false);

    if (Math.random() < 0.35 && this.deployOverlay) {
      this.deployOverlay.classList.remove("hidden");
      this.deployStatus?.classList.remove("rollback");
      this.deployFill?.classList.remove("rollback");
      if (this.deployFill) this.deployFill.style.width = "0%";
      if (this.deploySub) {
        this.deploySub.textContent = "Running final sanity checks on Friday at 4:59 PM...";
      }

      let pct = 0;
      clearInterval(this.deployInterval);
      clearTimeout(this.rollbackTimer);
      clearTimeout(this.ticketTimer);

      this.deployInterval = setInterval(() => {
        pct += 11;
        if (pct >= 99) {
          clearInterval(this.deployInterval);
          if (this.deployStatus) this.deployStatus.textContent = "Deploying to Prod... 99%";
          if (this.deployFill) this.deployFill.style.width = "99%";
          this.sound.playDeployTick(99);

          this.rollbackTimer = setTimeout(() => {
            if (this.deployStatus) {
              this.deployStatus.textContent = "ROLLBACK!";
              this.deployStatus.classList.add("rollback");
            }
            this.deployFill?.classList.add("rollback");
            if (this.deploySub) {
              this.deploySub.textContent = "Missing semicolon in production hotfix. Reverting...";
            }
            onCameraShake?.(0.65);
            this.sound.playRollbackAlarm();
            this.ticketTimer = setTimeout(() => this.showTicket(summary), 920);
          }, 740);
        } else {
          if (this.deployStatus) this.deployStatus.textContent = `Deploying to Prod... ${pct}%`;
          if (this.deployFill) this.deployFill.style.width = `${pct}%`;
          this.sound.playDeployTick(pct);
        }
      }, 95);
    } else {
      this.showTicket(summary);
    }
  }

  showTicket(summary) {
    this.deployOverlay?.classList.add("hidden");
    this.gameoverOverlay?.classList.remove("hidden");

    const ticketNum = Math.floor(1000 + Math.random() * 9000);
    const ticketId = `HR-${ticketNum}-OPS`;
    const meta = REASON_MAP[summary.lastHitKind] || REASON_MAP.bug;
    const roast = ROAST_LINES[Math.floor(Math.random() * ROAST_LINES.length)];
    const timeStr = formatTimePrecise(summary.elapsed);

    if (this.elTicketId) this.elTicketId.textContent = ticketId;
    if (this.elSeverity) this.elSeverity.textContent = meta.sev;
    if (this.elReason) this.elReason.textContent = meta.label;
    if (this.elTime) this.elTime.textContent = timeStr;
    if (this.elSeed) this.elSeed.textContent = summary.seed;
    if (this.elRoast) this.elRoast.textContent = `"${roast}"`;

    if (this.elScore) {
      this.elScore.textContent = String(summary.finalScore);
      if (summary.isNewRecord) {
        const badge = document.createElement("span");
        badge.className = "record-badge";
        badge.textContent = "NEW BEST";
        this.elScore.appendChild(badge);
      }
    }

    this.latestText = [
      "DEADLINE DODGER: OFFICE STREETS — HR TICKET SUMMARY",
      `Ticket ID: ${ticketId}`,
      `Reason: ${meta.label}`,
      `Severity: ${meta.sev}`,
      `Survival Time: ${timeStr}`,
      `Score: ${summary.finalScore}${summary.isNewRecord ? " (NEW RECORD)" : ""}`,
      `Peak Attention Stars: ${summary.peakStars}/5`,
      `Office Seed: ${summary.seed}`,
      `Notes: "${roast}"`
    ].join("\n");
  }

  copyTicket() {
    if (this.latestText) {
      this.hud.copyToClipboard(this.latestText, "HR Ticket copied to clipboard!");
    }
  }
}