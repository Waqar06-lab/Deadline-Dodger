import * as THREE from "three";
import { HALF_LANE } from "../world/officeStreets.js";

function makeLabelTexture(text, bgColor, fgColor, subText = "") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);

  ctx.fillStyle = fgColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = subText ? "900 40px Inter, Arial, sans-serif" : "900 50px Inter, Arial, sans-serif";
  ctx.fillText(text, 128, subText ? 48 : 64);

  if (subText) {
    ctx.font = "800 21px Inter, Arial, sans-serif";
    ctx.fillText(subText, 128, 92);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class HazardManager {
  constructor(scene, camera, labelsContainer, gradientMap) {
    this.scene = scene;
    this.camera = camera;
    this.labelsContainer = labelsContainer;
    this.gradientMap = gradientMap;
    this.entities = [];
    this.disposables = [];
    this.projVec = new THREE.Vector3();
    this.spawnTimer = 1.0;

    this._initSharedAssets();
  }

  _track(obj) {
    this.disposables.push(obj);
    return obj;
  }

  _initSharedAssets() {
    this.outlineMat = this._track(new THREE.MeshBasicMaterial({ color: 0x090612, side: THREE.BackSide }));
    this.shadowMat = this._track(new THREE.MeshBasicMaterial({ color: 0x070510, transparent: true, opacity: 0.42 }));
    this.shadowGeo = this._track(new THREE.CircleGeometry(1, 16));

    const texBug = this._track(makeLabelTexture("BUG", "#e11d48", "#ffffff", "CRITICAL"));
    const texMeeting = this._track(makeLabelTexture("MEETING", "#2563eb", "#ffffff", "60 MINS"));
    const texSync = this._track(makeLabelTexture("QUICK SYNC", "#f59e0b", "#0f172a", "GOT 2 MINS?"));
    const texEmail = this._track(makeLabelTexture("REPLY ALL", "#db2777", "#ffffff", "RE: URGENT"));
    const texReply = this._track(makeLabelTexture("PER MY LAST", "#7c3aed", "#ffffff", "EMAIL"));

    this.geometries = {
      bug: this._track(new THREE.BoxGeometry(1.06, 0.96, 1.06)),
      ping: this._track(new THREE.OctahedronGeometry(0.46, 0)),
      meeting: this._track(new THREE.BoxGeometry(2.15, 1.05, 0.46)),
      quick_sync: this._track(new THREE.BoxGeometry(1.16, 0.88, 0.86)),
      email: this._track(new THREE.BoxGeometry(1.22, 0.8, 0.36)),
      reply_copy: this._track(new THREE.BoxGeometry(1.12, 0.74, 0.34)),
      cup: this._track(new THREE.CylinderGeometry(0.36, 0.28, 0.62, 14)),
      lid: this._track(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 14))
    };

    this.materials = {
      bug: this._track(new THREE.MeshToonMaterial({ map: texBug, gradientMap: this.gradientMap })),
      ping: this._track(new THREE.MeshToonMaterial({ color: 0xfde047, emissive: 0xeab308, emissiveIntensity: 0.45, gradientMap: this.gradientMap })),
      meeting: this._track(new THREE.MeshToonMaterial({ map: texMeeting, gradientMap: this.gradientMap })),
      quick_sync: this._track(new THREE.MeshToonMaterial({ map: texSync, gradientMap: this.gradientMap })),
      email: this._track(new THREE.MeshToonMaterial({ map: texEmail, gradientMap: this.gradientMap })),
      reply_copy: this._track(new THREE.MeshToonMaterial({ map: texReply, gradientMap: this.gradientMap })),
      coffee: this._track(new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: this.gradientMap })),
      chai: this._track(new THREE.MeshToonMaterial({ color: 0x10b981, gradientMap: this.gradientMap })),
      decaf: this._track(new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: this.gradientMap })),
      lidDark: this._track(new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: this.gradientMap }))
    };
  }

  _createTag(text, cssClass) {
    if (!this.labelsContainer) return null;
    const el = document.createElement("div");
    el.className = `world-tag ${cssClass}`;
    el.textContent = text;
    this.labelsContainer.appendChild(el);
    return el;
  }

  _buildEntityVisual(kind) {
    const group = new THREE.Group();
    let radius = 0.52;
    let tagEl = null;

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;

    if (kind === "coffee" || kind === "chai" || kind === "decaf") {
      const cup = new THREE.Mesh(this.geometries.cup, this.materials[kind]);
      cup.position.y = 0.55;
      cup.castShadow = true;
      const outline = new THREE.Mesh(this.geometries.cup, this.outlineMat);
      outline.scale.setScalar(1.08);
      cup.add(outline);

      const lid = new THREE.Mesh(this.geometries.lid, this.materials.lidDark);
      lid.position.y = 0.88;
      group.add(cup, lid);
      shadow.scale.setScalar(0.45);
      group.add(shadow);

      const label = kind === "coffee" ? "COFFEE" : kind === "chai" ? "CHAI" : "DECAF?";
      tagEl = this._createTag(label, kind);
      radius = 0.52;
    } else {
      const geo = this.geometries[kind] || this.geometries.bug;
      const mat = this.materials[kind] || this.materials.bug;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.62;
      mesh.castShadow = true;

      const outline = new THREE.Mesh(geo, this.outlineMat);
      outline.scale.setScalar(1.06);
      mesh.add(outline);
      group.add(mesh);

      if (kind === "meeting") radius = 0.96;
      else if (kind === "ping") radius = 0.42;
      else radius = 0.54;

      shadow.scale.setScalar(radius);
      group.add(shadow);

      if (kind === "quick_sync") tagEl = this._createTag("Got 2 mins?", "sync");
      else if (kind === "email") tagEl = this._createTag("REPLY ALL", "email");
      else if (kind === "reply_copy") tagEl = this._createTag("Per my last email", "reply");
    }

    this.scene.add(group);
    return { group, radius, tagEl };
  }

  clear() {
    for (const ent of this.entities) {
      this.scene.remove(ent.group);
      if (ent.tagEl) ent.tagEl.remove();
    }
    this.entities = [];
    this.spawnTimer = 0.9;
  }

  spawnWave(prng, elapsed) {
    const paceScale = 1 + Math.min(0.65, elapsed / 90);
    const x = (prng() * 2 - 1) * (HALF_LANE - 0.55);
    const z = -34;

    for (const other of this.entities) {
      if (other.z < -27 && Math.abs(other.x - x) < 2.2) return;
    }

    const roll = prng();
    let kind = "bug";
    if (roll < 0.2) {
      const dRoll = prng();
      if (dRoll < 0.46) kind = "coffee";
      else if (dRoll < 0.84) kind = "chai";
      else kind = "decaf";
    } else if (roll < 0.29 && elapsed > 8) {
      kind = "email";
    } else if (roll < 0.43 && elapsed > 6) {
      kind = "quick_sync";
    } else if (roll < 0.62) {
      kind = "ping";
    } else if (roll < 0.8) {
      kind = "meeting";
    }

    const { group, radius, tagEl } = this._buildEntityVisual(kind);
    group.position.set(x, 0, z);

    let baseSpeed = 8.8;
    if (kind === "ping") baseSpeed = 13.4;
    else if (kind === "meeting") baseSpeed = 7.8;
    else if (kind === "quick_sync") baseSpeed = 10.2;
    else if (kind === "coffee" || kind === "chai" || kind === "decaf") baseSpeed = 8.4;

    this.entities.push({
      kind,
      group,
      radius,
      tagEl,
      x,
      z,
      vx: 0,
      vz: baseSpeed * paceScale,
      syncPhase: kind === "quick_sync" ? "approach" : null,
      syncTimer: 0,
      dodged: false
    });
  }

  spawnReplyAllChain(originX, originZ) {
    const offsets = [-2.4, 0, 2.4];
    offsets.forEach((dx, idx) => {
      const { group, radius, tagEl } = this._buildEntityVisual("reply_copy");
      const startX = Math.max(-HALF_LANE, Math.min(HALF_LANE, originX + dx * 0.35));
      const startZ = Math.min(-7, originZ - 5.5 - idx * 1.8);
      group.position.set(startX, 0, startZ);

      this.entities.push({
        kind: "reply_copy",
        group,
        radius,
        tagEl,
        x: startX,
        z: startZ,
        vx: dx * 1.25,
        vz: 9.8,
        syncPhase: null,
        syncTimer: 0,
        dodged: false
      });
    });
  }

  update(dt, nowMs, elapsed, cruiseFactor, playerX, playerZ, prng, callbacks) {
    this.spawnTimer -= dt * cruiseFactor;
    if (this.spawnTimer <= 0) {
      this.spawnWave(prng, elapsed);
      const baseGap = Math.max(0.58, 1.28 - elapsed * 0.006);
      this.spawnTimer = baseGap * (0.85 + prng() * 0.45);
    }

    for (let i = this.entities.length - 1; i >= 0; i -= 1) {
      const ent = this.entities[i];
      const prevZ = ent.z;

      if (ent.kind === "quick_sync") {
        if (ent.syncPhase === "approach") {
          ent.z += ent.vz * cruiseFactor * dt;
          if (ent.z >= -9.5) {
            ent.syncPhase = "pause";
            ent.syncTimer = 0.85;
            callbacks.onSyncAlert?.();
          }
        } else if (ent.syncPhase === "pause") {
          ent.syncTimer -= dt;
          ent.group.children[0].position.x = Math.sin(nowMs * 0.045) * 0.08;
          if (ent.syncTimer <= 0) {
            ent.syncPhase = "dive";
            ent.group.children[0].position.x = 0;
            const dx = playerX - ent.x;
            const dz = playerZ - ent.z;
            const len = Math.hypot(dx, dz) || 1;
            const diveSpeed = 16.2 + Math.min(4.5, elapsed * 0.08);
            ent.vx = (dx / len) * diveSpeed;
            ent.vz = (dz / len) * diveSpeed;
          }
        } else {
          ent.x += ent.vx * dt;
          ent.z += ent.vz * cruiseFactor * dt;
        }
      } else {
        ent.x += ent.vx * dt;
        ent.z += ent.vz * cruiseFactor * dt;
        if (ent.x < -HALF_LANE || ent.x > HALF_LANE) {
          ent.vx *= -1;
          ent.x = Math.max(-HALF_LANE, Math.min(HALF_LANE, ent.x));
        }
      }

      ent.group.position.set(ent.x, 0, ent.z);

      if (ent.kind === "ping" || ent.kind === "coffee" || ent.kind === "chai" || ent.kind === "decaf") {
        ent.group.children[0].rotation.y += dt * 2.4;
      }

      if (ent.tagEl) {
        if (ent.z > -28 && ent.z < playerZ + 2) {
          this.projVec.set(ent.x, 1.5, ent.z).project(this.camera);
          if (this.projVec.z < 1) {
            const sx = (this.projVec.x * 0.5 + 0.5) * window.innerWidth;
            const sy = (-this.projVec.y * 0.5 + 0.5) * window.innerHeight;
            ent.tagEl.style.opacity = "1";
            ent.tagEl.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
          } else {
            ent.tagEl.style.opacity = "0";
          }
        } else {
          ent.tagEl.style.opacity = "0";
        }
      }

      const zMin = Math.min(prevZ, ent.z);
      const zMax = Math.max(prevZ, ent.z);
      const overlapsZ = zMax >= playerZ - 0.58 && zMin <= playerZ + 0.58;
      const distX = Math.abs(ent.x - playerX);
      const hitDistX = ent.radius + 0.42;

      if (overlapsZ && distX < hitDistX) {
        const hitKind = ent.kind;
        const hitX = ent.x;
        const hitZ = ent.z;
        this.scene.remove(ent.group);
        if (ent.tagEl) ent.tagEl.remove();
        this.entities.splice(i, 1);
        const keepGoing = callbacks.onCollision?.(hitKind, hitX, hitZ);
        if (!keepGoing) return;
        continue;
      }

      if (
        !ent.dodged &&
        ent.kind !== "coffee" &&
        ent.kind !== "chai" &&
        ent.kind !== "decaf" &&
        ent.kind !== "email" &&
        ent.z > playerZ + 0.72
      ) {
        ent.dodged = true;
        if (distX < hitDistX + 1.05) callbacks.onCloseDodge?.();
      }

      if (ent.z > 9.5) {
        this.scene.remove(ent.group);
        if (ent.tagEl) ent.tagEl.remove();
        this.entities.splice(i, 1);
      }
    }
  }

  dispose() {
    this.clear();
    for (const item of this.disposables) {
      if (item && typeof item.dispose === "function") item.dispose();
    }
    this.disposables = [];
  }
}