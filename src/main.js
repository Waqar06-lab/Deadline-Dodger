import * as THREE from "three";
import { getDailySeedString, randomSeedString, sanitizeSeed, createPRNG } from "./systems/seededRng.js";
import { SoundEngine } from "./systems/audio.js";
import { OfficeStreetsWorld, HALF_LANE, createToonGradientMap } from "./world/officeStreets.js";
import { OfficeBaysManager } from "./world/officeBays.js";
import { InternPlayer } from "./entities/player.js";
import { HazardManager } from "./entities/hazards.js";
import { HUDController } from "./ui/hud.js";
import { HRTicketController } from "./ui/hrTicket.js";

const HIGH_SCORE_KEY = "deadline_dodger_highscore_v2";
const EXCUSE_LINES = ["Mic is muted", "Per my last email", "Checking connection", "Let's circle back"];
const MANAGER_QUOTES = ["Camera on?", "Got a sec?", "Quick status update?", "Circle back at 5?"];

const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 110);

const gradientMap = createToonGradientMap();
const sound = new SoundEngine();
const hud = new HUDController();
const hrTicket = new HRTicketController(sound, hud);
const streets = new OfficeStreetsWorld(scene, camera);
const bays = new OfficeBaysManager(scene, camera, document.getElementById("bay-signs-layer"), gradientMap);
const player = new InternPlayer(scene, gradientMap, 3.4);
const hazards = new HazardManager(scene, camera, document.getElementById("floating-labels"), gradientMap);

const state = {
  mode: "start",
  seed: getDailySeedString(),
  prng: createPRNG(getDailySeedString()),
  highScore: Number(localStorage.getItem(HIGH_SCORE_KEY) || 0),
  score: 0,
  elapsed: 0,
  stress: 0,
  wantedStars: 0,
  peakStars: 0,
  dodges: 0,
  playerX: 0,
  playerVelX: 0,
  targetDragDelta: 0,
  drinkEffect: null,
  wifiLagTimer: 0,
  nextWifiDropAt: 18,
  wifiLagStepAccum: 0,
  hitFlashTimer: 0,
  cameraShake: 0,
  lastHitKind: "bug",
  cameoCooldown: 4,
  speechTimer: 0,
  keys: { left: false, right: false, up: false, down: false }
};

hud.setSeedField(state.seed);
hud.setHighScore(state.highScore);

function triggerExcuse(text) {
  hud.showSpeechBubble(text);
  state.speechTimer = 1.35;
}

function startRun() {
  sound.ensureContext();
  state.seed = sanitizeSeed(hud.getSeedInputValue());
  hud.setSeedField(state.seed);

  state.prng = createPRNG(state.seed);
  state.mode = "playing";
  state.score = 0;
  state.elapsed = 0;
  state.stress = 0;
  state.wantedStars = 0;
  state.peakStars = 0;
  state.dodges = 0;
  state.playerX = 0;
  state.playerVelX = 0;
  state.targetDragDelta = 0;
  state.drinkEffect = null;
  state.wifiLagTimer = 0;
  state.nextWifiDropAt = 16 + state.prng() * 11;
  state.wifiLagStepAccum = 0;
  state.hitFlashTimer = 0;
  state.cameraShake = 0;
  state.lastHitKind = "bug";
  state.cameoCooldown = 4;
  state.speechTimer = 0;

  hazards.clear();
  streets.resetPockets();
  bays.reset(state.seed);
  hud.setWifiLag(false);
  hud.setLoungeActive(false);
  hud.hideSpeechBubble();
  hud.hideStartAndPause();
  hrTicket.hideAll();
  hud.update(state, streets.getPhaseName(0));
}

function togglePause() {
  if (state.mode === "playing") {
    state.mode = "paused";
    hud.showPauseOverlay(state.seed);
  } else if (state.mode === "paused") {
    state.mode = "playing";
    hud.hidePauseOverlay();
  }
}

function endRun() {
  state.mode = "gameover";
  bays.hideAllSigns();
  const finalScore = Math.floor(state.score);
  let isNewRecord = false;
  if (finalScore > state.highScore) {
    state.highScore = finalScore;
    localStorage.setItem(HIGH_SCORE_KEY, String(state.highScore));
    isNewRecord = true;
    hud.setHighScore(state.highScore);
  }
  hrTicket.triggerEndSequence(
    {
      finalScore,
      isNewRecord,
      elapsed: state.elapsed,
      seed: state.seed,
      lastHitKind: state.lastHitKind,
      peakStars: Math.round(state.peakStars)
    },
    (shake) => {
      state.cameraShake = shake;
    }
  );
}

function handleCollision(kind, hitX, hitZ) {
  if (kind === "coffee" || kind === "chai" || kind === "decaf") {
    sound.playDrink(kind);
    if (kind === "coffee") {
      state.stress = Math.max(0, state.stress - 18);
      state.drinkEffect = { type: "coffee", timer: 5.0 };
      triggerExcuse("Triple shot espresso!");
    } else if (kind === "chai") {
      state.stress = Math.max(0, state.stress - 30);
      state.wantedStars = Math.max(0, state.wantedStars - 1.5);
      state.drinkEffect = { type: "chai", timer: 5.5 };
      triggerExcuse("Chai break, zero panic");
    } else {
      state.stress = Math.min(99, state.stress + 6);
      state.drinkEffect = { type: "decaf", timer: 4.0 };
      triggerExcuse("Wait... is this decaf?!");
    }
    state.score += 50;
    return true;
  }

  if (kind === "email") {
    sound.playReplyAll();
    hud.showToast("Reply-All Chain Reaction!");
    state.stress = Math.min(100, state.stress + 8);
    state.wantedStars = Math.min(5, state.wantedStars + 1);
    state.peakStars = Math.max(state.peakStars, state.wantedStars);
    state.score += 25;
    hazards.spawnReplyAllChain(hitX, hitZ);
    if (state.stress >= 100) {
      state.lastHitKind = "reply_copy";
      endRun();
      return false;
    }
    return true;
  }

  sound.playHit();
  state.cameraShake = 0.45;
  state.hitFlashTimer = 0.25;
  state.lastHitKind = kind;
  state.wantedStars = Math.min(5, state.wantedStars + 0.85);
  state.peakStars = Math.max(state.peakStars, state.wantedStars);

  const dmgMap = { bug: 18, ping: 14, meeting: 22, quick_sync: 20, reply_copy: 15 };
  state.stress = Math.min(100, state.stress + (dmgMap[kind] || 18));
  if (state.stress >= 100) {
    endRun();
    return false;
  }
  return true;
}

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = true;
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") state.keys.up = true;
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") state.keys.down = true;
  if (e.key === "p" || e.key === "P") {
    if (state.mode === "playing" || state.mode === "paused") togglePause();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = false;
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") state.keys.up = false;
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") state.keys.down = false;
});

let dragging = false;
let lastPointerX = 0;
canvas?.addEventListener("pointerdown", (e) => {
  if (state.mode !== "playing") return;
  dragging = true;
  lastPointerX = e.clientX;
  sound.ensureContext();
});
window.addEventListener("pointermove", (e) => {
  if (!dragging || state.mode !== "playing") return;
  const dx = e.clientX - lastPointerX;
  lastPointerX = e.clientX;
  state.targetDragDelta += (dx / Math.max(320, window.innerWidth)) * 16.5;
});
window.addEventListener("pointerup", () => { dragging = false; });
window.addEventListener("pointercancel", () => { dragging = false; });

document.getElementById("btn-start")?.addEventListener("click", startRun);
document.getElementById("btn-restart")?.addEventListener("click", startRun);
document.getElementById("btn-pause-restart")?.addEventListener("click", startRun);
document.getElementById("btn-pause")?.addEventListener("click", togglePause);
document.getElementById("btn-resume")?.addEventListener("click", togglePause);

document.getElementById("btn-menu")?.addEventListener("click", () => {
  state.mode = "start";
  hrTicket.hideAll();
  bays.hideAllSigns();
  hud.showStartOverlay();
});

document.getElementById("btn-pause-menu")?.addEventListener("click", () => {
  state.mode = "start";
  hazards.clear();
  bays.hideAllSigns();
  hud.showStartOverlay();
});

document.getElementById("btn-daily-seed")?.addEventListener("click", () => hud.setSeedField(getDailySeedString()));
document.getElementById("btn-random-seed")?.addEventListener("click", () => hud.setSeedField(randomSeedString()));
document.getElementById("btn-copy-seed")?.addEventListener("click", () => {
  const clean = sanitizeSeed(hud.getSeedInputValue());
  hud.setSeedField(clean);
  hud.copyToClipboard(clean, `Copied seed: ${clean}`);
});
document.getElementById("hud-seed-chip")?.addEventListener("click", () => hud.copyToClipboard(state.seed, `Copied seed: ${state.seed}`));
document.getElementById("btn-copy-ticket")?.addEventListener("click", () => hrTicket.copyTicket());

const btnMute = document.getElementById("btn-mute");
btnMute?.addEventListener("click", () => {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? "SFX: OFF" : "SFX: ON";
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const speechProj = new THREE.Vector3();
let lastTime = performance.now();

function animate(nowMs) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0, (nowMs - lastTime) / 1000));
  lastTime = nowMs;

  if (state.mode === "playing") {
    state.elapsed += dt;
    state.score += dt * 18;
    sound.updateHeartbeat(state.stress, nowMs);

    if (state.drinkEffect) {
      state.drinkEffect.timer -= dt;
      if (state.drinkEffect.timer <= 0) state.drinkEffect = null;
    }

    if (state.elapsed >= state.nextWifiDropAt && state.wifiLagTimer <= 0) {
      state.wifiLagTimer = 1.5;
      state.nextWifiDropAt = state.elapsed + 19 + state.prng() * 11;
      hud.setWifiLag(true);
      triggerExcuse("Checking connection");
    }

    let controlDt = dt;
    if (state.wifiLagTimer > 0) {
      state.wifiLagTimer -= dt;
      state.wifiLagStepAccum += dt;
      if (state.wifiLagStepAccum < 0.14) controlDt = 0;
      else {
        controlDt = state.wifiLagStepAccum * 0.72;
        state.wifiLagStepAccum = 0;
      }
      if (state.wifiLagTimer <= 0) hud.setWifiLag(false);
    }

    let moveDir = 0;
    if (state.keys.left) moveDir -= 1;
    if (state.keys.right) moveDir += 1;

    let cruiseFactor = 1.0;
    if (state.keys.up) cruiseFactor = 1.25;
    else if (state.keys.down) cruiseFactor = 0.78;

    let maxSpeed = 8.8;
    let accel = 44;
    let damping = 12;
    if (state.drinkEffect) {
      if (state.drinkEffect.type === "coffee") {
        maxSpeed = 12.2;
        accel = 36;
        damping = 4.2;
      } else if (state.drinkEffect.type === "chai") {
        maxSpeed = 9.4;
        accel = 64;
        damping = 18;
      } else {
        maxSpeed = 5.2;
        accel = 20;
        damping = 8;
      }
    }

    if (controlDt > 0) {
      if (moveDir !== 0) state.playerVelX += moveDir * accel * controlDt;
      else state.playerVelX -= state.playerVelX * Math.min(1, damping * controlDt);

      state.playerVelX = Math.max(-maxSpeed, Math.min(maxSpeed, state.playerVelX));
      const dragFactor = state.drinkEffect?.type === "decaf" ? 0.55 : 1;
      const dragStep = state.targetDragDelta * dragFactor;
      state.targetDragDelta = 0;

      state.playerX = Math.max(
        -HALF_LANE,
        Math.min(HALF_LANE, state.playerX + state.playerVelX * controlDt + dragStep)
      );
      if (state.playerX === -HALF_LANE || state.playerX === HALF_LANE) state.playerVelX = 0;
    }

    if (state.hitFlashTimer > 0) state.hitFlashTimer -= dt;
    if (state.cameraShake > 0) state.cameraShake = Math.max(0, state.cameraShake - dt * 1.8);

    const cruiseSpeed = (9.5 + Math.min(5, state.elapsed * 0.08)) * cruiseFactor;
    const streetInfo = streets.update(
      dt,
      cruiseSpeed,
      state.elapsed,
      state.playerX,
      state.playerVelX,
      player.z,
      state.cameraShake,
      state.prng
    );
    bays.update(dt, cruiseSpeed, player.z);

    hud.setLoungeActive(streetInfo.inLounge);
    if (streetInfo.inLounge) {
      state.stress = Math.max(0, state.stress - 6.5 * dt);
      state.wantedStars = Math.max(0, state.wantedStars - 0.65 * dt);
    } else if (state.wantedStars > 0) {
      state.wantedStars = Math.max(0, state.wantedStars - 0.06 * dt);
    }

    hazards.update(dt, nowMs, state.elapsed, cruiseFactor, state.playerX, player.z, state.prng, {
      onSyncAlert: () => sound.playSyncAlert(),
      onCollision: handleCollision,
      onCloseDodge: () => {
        state.dodges += 1;
        state.score += 35;
        sound.playDodge();
        triggerExcuse(EXCUSE_LINES[Math.floor(Math.random() * EXCUSE_LINES.length)]);
      }
    });

    if (state.stress >= 65 || state.wantedStars >= 3) {
      state.cameoCooldown -= dt;
      if (state.cameoCooldown <= 0) {
        hud.triggerManagerCameo(MANAGER_QUOTES[Math.floor(Math.random() * MANAGER_QUOTES.length)]);
        state.cameoCooldown = Math.max(4.5, 9 - state.wantedStars * 0.8);
      }
    }

    if (state.speechTimer > 0) {
      state.speechTimer -= dt;
      speechProj.set(state.playerX, 2.45, player.z).project(camera);
      hud.positionSpeechBubble(
        (speechProj.x * 0.5 + 0.5) * window.innerWidth,
        (-speechProj.y * 0.5 + 0.5) * window.innerHeight
      );
      if (state.speechTimer <= 0) hud.hideSpeechBubble();
    }

    player.update(state.playerX, state.playerVelX, state.elapsed, state.hitFlashTimer);
    const mood = hud.update(state, streetInfo.phaseName);
    player.setMood(mood);
  } else {
    player.update(state.playerX, 0, nowMs * 0.0008, 0);
    streets.update(0, 0, state.elapsed, state.playerX, 0, player.z, state.cameraShake, null);
  }

  renderer.render(scene, camera);
}

window.addEventListener("beforeunload", () => {
  hazards.dispose();
  bays.dispose();
  streets.dispose();
  player.dispose();
  gradientMap.dispose();
  renderer.dispose();
});

requestAnimationFrame(animate);