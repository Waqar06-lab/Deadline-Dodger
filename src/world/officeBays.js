import * as THREE from "three";
import { LANE_WIDTH } from "./officeStreets.js";
import { createPRNG } from "../systems/seededRng.js";

export const OFFICE_BAY_NAMES = [
  "Developer Hall A",
  "Developer Hall B",
  "Developer Hall C",
  "Developer Hall D",
  "Developer Hall E",
  "Developer Hall F",
  "Developer Hall G",
  "HR Office",
  "CEO Office",
  "CTO Office",
  "Conference Hall",
  "Meeting Room 1",
  "Meeting Room 2",
  "Meeting Room 3",
  "Meeting Room 4"
];

const CHUNK_LENGTH = 10.5;
const CHUNK_COUNT = 8;
const MAX_VISIBLE_SIGNS = 4;
const WALL_X = LANE_WIDTH / 2 + 0.52;

export class OfficeBaysManager {
  constructor(scene, camera, signsContainer, gradientMap) {
    this.scene = scene;
    this.camera = camera;
    this.signsContainer = signsContainer;
    this.gradientMap = gradientMap;
    this.chunks = [];
    this.signPool = [];
    this.disposables = [];
    this.projVec = new THREE.Vector3();

    this.leftBayStreak = 0;
    this.rightBayStreak = 0;
    this.bayRng = createPRNG("OFFICE-DEFAULT::BAYS");

    this._initSharedAssets();
    this._initSignPool();
    this._initChunks();
  }

  _track(obj) {
    this.disposables.push(obj);
    return obj;
  }

  _initSharedAssets() {
    this.wallMat = this._track(new THREE.MeshToonMaterial({ color: 0x2a2444, gradientMap: this.gradientMap }));
    this.glassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0xffb36b,
        emissive: 0xfb7185,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.48,
        roughness: 0.15
      })
    );
    this.frameMat = this._track(new THREE.MeshToonMaterial({ color: 0xfbbf24, gradientMap: this.gradientMap }));
    this.execFrameMat = this._track(new THREE.MeshToonMaterial({ color: 0xf472b6, gradientMap: this.gradientMap }));
    this.interiorMat = this._track(
      new THREE.MeshStandardMaterial({ color: 0x1a1530, emissive: 0x38bdf8, emissiveIntensity: 0.22, roughness: 0.7 })
    );
    this.doorMat = this._track(new THREE.MeshToonMaterial({ color: 0x3b82f6, gradientMap: this.gradientMap }));

    this.wallGeo = this._track(new THREE.BoxGeometry(0.45, 4.6, CHUNK_LENGTH));
    this.glassWindowGeo = this._track(new THREE.BoxGeometry(0.14, 3.3, CHUNK_LENGTH * 0.76));
    this.pillarGeo = this._track(new THREE.BoxGeometry(0.55, 4.8, 0.55));
    this.bayBackGeo = this._track(new THREE.BoxGeometry(0.3, 4.4, CHUNK_LENGTH));
    this.bayFloorGeo = this._track(new THREE.BoxGeometry(2.6, 0.15, CHUNK_LENGTH));
    this.baySideGeo = this._track(new THREE.BoxGeometry(2.5, 4.4, 0.35));
    this.bayHeaderGeo = this._track(new THREE.BoxGeometry(2.5, 1.05, CHUNK_LENGTH));
    this.doorGeo = this._track(new THREE.BoxGeometry(0.22, 2.7, 2.1));
    this.plaqueGeo = this._track(new THREE.BoxGeometry(0.18, 0.52, 3.4));
  }

  _initSignPool() {
    for (let i = 0; i < MAX_VISIBLE_SIGNS * 2; i += 1) {
      const el = document.createElement("div");
      el.className = "bay-sign";
      el.style.opacity = "0";
      this.signsContainer?.appendChild(el);
      this.signPool.push(el);
    }
  }

  _buildWallSide(side) {
    const group = new THREE.Group();
    const wall = new THREE.Mesh(this.wallGeo, this.wallMat);
    wall.position.set(side * WALL_X, 2.3, 0);
    wall.receiveShadow = true;
    group.add(wall);

    const glass = new THREE.Mesh(this.glassWindowGeo, this.glassMat);
    glass.position.set(side * (WALL_X - 0.18), 2.55, 0);
    group.add(glass);

    const pillar = new THREE.Mesh(this.pillarGeo, this.wallMat);
    pillar.position.set(side * (WALL_X - 0.05), 2.4, -CHUNK_LENGTH / 2 + 0.3);
    group.add(pillar);
    return group;
  }

  _buildBaySide(side) {
    const group = new THREE.Group();
    const recessDepth = 2.4;
    const innerX = side * WALL_X;
    const outerX = side * (WALL_X + recessDepth);
    const midX = (innerX + outerX) / 2;

    const bayFloor = new THREE.Mesh(this.bayFloorGeo, this.interiorMat);
    bayFloor.position.set(midX, 0.02, 0);
    group.add(bayFloor);

    const backWall = new THREE.Mesh(this.bayBackGeo, this.interiorMat);
    backWall.position.set(outerX, 2.2, 0);
    group.add(backWall);

    [-1, 1].forEach((endZ) => {
      const jamb = new THREE.Mesh(this.baySideGeo, this.wallMat);
      jamb.position.set(midX, 2.2, endZ * (CHUNK_LENGTH / 2 - 0.2));
      group.add(jamb);
    });

    const header = new THREE.Mesh(this.bayHeaderGeo, this.wallMat);
    header.position.set(midX, 3.88, 0);
    group.add(header);

    const door = new THREE.Mesh(this.doorGeo, this.doorMat);
    door.position.set(outerX - side * 0.25, 1.35, -1.2);
    group.add(door);

    const interiorGlow = new THREE.Mesh(this.glassWindowGeo, this.glassMat);
    interiorGlow.scale.set(1, 0.65, 0.42);
    interiorGlow.position.set(outerX - side * 0.22, 2.0, 1.8);
    group.add(interiorGlow);

    const plaque = new THREE.Mesh(this.plaqueGeo, this.frameMat);
    plaque.position.set(innerX - side * 0.08, 3.62, 0);
    group.add(plaque);

    return { group, plaque };
  }

  _initChunks() {
    for (let i = 0; i < CHUNK_COUNT; i += 1) {
      const zPos = 8 - i * CHUNK_LENGTH;
      const leftWall = this._buildWallSide(-1);
      const rightWall = this._buildWallSide(1);
      const leftBay = this._buildBaySide(-1);
      const rightBay = this._buildBaySide(1);

      const root = new THREE.Group();
      root.position.set(0, 0, zPos);
      root.add(leftWall, rightWall, leftBay.group, rightBay.group);
      this.scene.add(root);

      this.chunks.push({
        root,
        z: zPos,
        left: { wall: leftWall, bay: leftBay.group, plaque: leftBay.plaque, isBay: false, label: "" },
        right: { wall: rightWall, bay: rightBay.group, plaque: rightBay.plaque, isBay: false, label: "" }
      });
    }
  }

  _pickNextBayName() {
    const idx = Math.floor(this.bayRng() * OFFICE_BAY_NAMES.length);
    return OFFICE_BAY_NAMES[idx];
  }

  _configureChunk(chunk) {
    let leftIsBay = this.bayRng() < 0.56;
    if (this.leftBayStreak >= 2) leftIsBay = false;

    let rightIsBay = this.bayRng() < 0.56;
    if (this.rightBayStreak >= 2) rightIsBay = false;

    if (!leftIsBay && !rightIsBay && this.bayRng() < 0.65) {
      if (this.leftBayStreak === 0) leftIsBay = true;
      else if (this.rightBayStreak === 0) rightIsBay = true;
    }

    this.leftBayStreak = leftIsBay ? this.leftBayStreak + 1 : 0;
    this.rightBayStreak = rightIsBay ? this.rightBayStreak + 1 : 0;

    this._applySideConfig(chunk.left, leftIsBay);
    this._applySideConfig(chunk.right, rightIsBay);
  }

  _applySideConfig(sideObj, isBay) {
    sideObj.isBay = isBay;
    sideObj.wall.visible = !isBay;
    sideObj.bay.visible = isBay;

    if (isBay) {
      const name = this._pickNextBayName();
      sideObj.label = name;
      const isExec = name.includes("CEO") || name.includes("CTO") || name.includes("HR");
      sideObj.plaque.material = isExec ? this.execFrameMat : this.frameMat;
    } else {
      sideObj.label = "";
    }
  }

  reset(seedStr) {
    this.bayRng = createPRNG(`${seedStr}::OFFICE_BAYS`);
    this.leftBayStreak = 0;
    this.rightBayStreak = 0;

    this.chunks.forEach((chunk, idx) => {
      chunk.z = 8 - idx * CHUNK_LENGTH;
      chunk.root.position.z = chunk.z;
      this._configureChunk(chunk);
    });
    this.hideAllSigns();
  }

  hideAllSigns() {
    for (const el of this.signPool) el.style.opacity = "0";
  }

  update(dt, cruiseSpeed, playerZ) {
    const minZ = 8 - CHUNK_COUNT * CHUNK_LENGTH;
    for (const chunk of this.chunks) {
      chunk.z += cruiseSpeed * dt;
      if (chunk.z > 8 + CHUNK_LENGTH) {
        chunk.z -= CHUNK_COUNT * CHUNK_LENGTH;
        if (chunk.z < minZ) chunk.z = minZ;
        this._configureChunk(chunk);
      }
      chunk.root.position.z = chunk.z;
    }
    this._updateCulledBaySigns(playerZ);
  }

  _updateCulledBaySigns(playerZ) {
    const candidates = [];
    for (const chunk of this.chunks) {
      if (chunk.z > playerZ - 1.2 || chunk.z < playerZ - 28) continue;
      const dist = Math.abs(playerZ - chunk.z);

      if (chunk.left.isBay && chunk.left.label) {
        candidates.push({ dist, x: -(WALL_X - 0.15), y: 3.72, z: chunk.z, label: chunk.left.label });
      }
      if (chunk.right.isBay && chunk.right.label) {
        candidates.push({ dist, x: WALL_X - 0.15, y: 3.72, z: chunk.z, label: chunk.right.label });
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);
    const active = candidates.slice(0, MAX_VISIBLE_SIGNS);

    for (let i = 0; i < this.signPool.length; i += 1) {
      const el = this.signPool[i];
      const item = active[i];
      if (!item) {
        el.style.opacity = "0";
        continue;
      }
      this.projVec.set(item.x, item.y, item.z).project(this.camera);
      if (this.projVec.z >= 1) {
        el.style.opacity = "0";
        continue;
      }
      const sx = (this.projVec.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-this.projVec.y * 0.5 + 0.5) * window.innerHeight;
      const isExec = item.label.includes("CEO") || item.label.includes("CTO") || item.label.includes("HR");

      el.textContent = item.label;
      el.classList.toggle("exec", isExec);
      el.style.opacity = "1";
      el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
    }
  }

  dispose() {
    this.hideAllSigns();
    for (const el of this.signPool) el.remove();
    this.signPool = [];
    for (const item of this.disposables) {
      if (item && typeof item.dispose === "function") item.dispose();
    }
    this.disposables = [];
  }
}