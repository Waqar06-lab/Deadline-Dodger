import * as THREE from "three";

export const LANE_WIDTH = 11.6;
export const HALF_LANE = LANE_WIDTH / 2 - 0.85;

export const SPRINT_PHASES = [
  {
    name: "MORNING GOLD",
    bg: 0x1d132b,
    fog: 0x261638,
    keyColor: 0xffb36b,
    hemiSky: 0xffe4c4,
    hemiGround: 0x241738,
    rimColor: 0x38bdf8,
    shaftOpacity: 0.14
  },
  {
    name: "MIDDAY NEON",
    bg: 0x111a32,
    fog: 0x162244,
    keyColor: 0xfff3d6,
    hemiSky: 0xc7e9ff,
    hemiGround: 0x1a1e3c,
    rimColor: 0x22d3ee,
    shaftOpacity: 0.11
  },
  {
    name: "SUNSET CRUNCH",
    bg: 0x241026,
    fog: 0x331432,
    keyColor: 0xff7a59,
    hemiSky: 0xffb4a2,
    hemiGround: 0x261133,
    rimColor: 0xf472b6,
    shaftOpacity: 0.17
  },
  {
    name: "MIDNIGHT DEPLOY",
    bg: 0x0b0f22,
    fog: 0x101530,
    keyColor: 0xa5b4fc,
    hemiSky: 0x93c5fd,
    hemiGround: 0x110e24,
    rimColor: 0xc084fc,
    shaftOpacity: 0.1
  }
];

export function createToonGradientMap() {
  const data = new Uint8Array([
    78, 78, 98, 255,
    142, 142, 165, 255,
    210, 210, 226, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeBoulevardTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, "#17142b");
  grad.addColorStop(0.5, "#1f1c38");
  grad.addColorStop(1, "#17142b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = "rgba(251, 146, 60, 0.06)";
  ctx.fillRect(42, 0, 18, 512);
  ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
  ctx.fillRect(452, 0, 18, 512);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 22]);
  [170, 342].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  return tex;
}

export class OfficeStreetsWorld {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.disposables = [];
    this.shaftMaterials = [];
    this.pockets = [];
    this._tmpColor = new THREE.Color();

    this.baseCamPos = new THREE.Vector3(0, 6.4, 9.2);
    this.baseLookAt = new THREE.Vector3(0, 0.9, -6.5);

    this._setupAtmosphere();
    this._setupFloorAndCurbs();
    this._setupVolumetricShafts();
    this._setupStreetPockets();
  }

  _track(obj) {
    this.disposables.push(obj);
    return obj;
  }

  _setupAtmosphere() {
    const initial = SPRINT_PHASES[0];
    this.scene.background = new THREE.Color(initial.bg);
    this.scene.fog = new THREE.FogExp2(initial.fog, 0.022);

    this.hemiLight = new THREE.HemisphereLight(initial.hemiSky, initial.hemiGround, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(initial.keyColor, 1.25);
    this.dirLight.position.set(10, 18, 10);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 65;
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 34;
    this.dirLight.shadow.camera.bottom = -16;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.PointLight(initial.rimColor, 1.35, 36);
    this.rimLight.position.set(-7, 4.5, 2);
    this.scene.add(this.rimLight);

    this.sunsetBackLight = new THREE.PointLight(0xfb7185, 1.15, 42);
    this.sunsetBackLight.position.set(6, 5.5, -18);
    this.scene.add(this.sunsetBackLight);
  }

  _setupFloorAndCurbs() {
    this.floorTex = this._track(makeBoulevardTexture());
    const floorGeo = this._track(new THREE.PlaneGeometry(LANE_WIDTH, 76));
    const floorMat = this._track(
      new THREE.MeshStandardMaterial({ map: this.floorTex, roughness: 0.22, metalness: 0.35 })
    );
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.set(0, 0, -24);
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    const curbGeo = this._track(new THREE.BoxGeometry(0.45, 0.28, 76));
    const curbMat = this._track(
      new THREE.MeshStandardMaterial({ color: 0x312e4a, roughness: 0.35, metalness: 0.3 })
    );
    const neonTrimGeo = this._track(new THREE.BoxGeometry(0.08, 0.08, 76));
    const neonTrimMat = this._track(new THREE.MeshBasicMaterial({ color: 0xfb923c }));

    [-1, 1].forEach((side) => {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (LANE_WIDTH / 2 + 0.22), 0.14, -24);
      curb.receiveShadow = true;
      this.scene.add(curb);

      const trim = new THREE.Mesh(neonTrimGeo, neonTrimMat);
      trim.position.set(side * (LANE_WIDTH / 2 + 0.02), 0.29, -24);
      this.scene.add(trim);
    });

    const subFloorGeo = this._track(new THREE.PlaneGeometry(60, 80));
    const subFloorMat = this._track(new THREE.MeshStandardMaterial({ color: 0x0b0816, roughness: 0.9 }));
    const subFloor = new THREE.Mesh(subFloorGeo, subFloorMat);
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.set(0, -0.06, -24);
    this.scene.add(subFloor);
  }

  _setupVolumetricShafts() {
    const shaftGeo = this._track(new THREE.PlaneGeometry(5.5, 16));
    [-12, -28, -44].forEach((zPos, idx) => {
      const mat = this._track(
        new THREE.MeshBasicMaterial({
          color: idx % 2 === 0 ? 0xffb36b : 0xf472b6,
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        })
      );
      this.shaftMaterials.push(mat);
      const shaft = new THREE.Mesh(shaftGeo, mat);
      shaft.position.set(idx % 2 === 0 ? -2.2 : 2.2, 4.8, zPos);
      shaft.rotation.z = idx % 2 === 0 ? -0.45 : 0.45;
      shaft.rotation.y = 0.25;
      this.scene.add(shaft);
    });
  }

  _setupStreetPockets() {
    const loungeGroup = new THREE.Group();
    const padGeo = this._track(new THREE.CylinderGeometry(2.1, 2.2, 0.04, 24));
    const padMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x059669,
        emissive: 0x10b981,
        emissiveIntensity: 0.45,
        roughness: 0.2
      })
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.02;
    loungeGroup.add(pad);

    const ringGeo = this._track(new THREE.RingGeometry(2.1, 2.32, 28));
    const ringMat = this._track(new THREE.MeshBasicMaterial({ color: 0x6ee7b7, side: THREE.DoubleSide }));
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.045;
    loungeGroup.add(ring);
    loungeGroup.position.set(-2.6, 0, -24);
    this.scene.add(loungeGroup);
    this.pockets.push({ kind: "lounge", group: loungeGroup, x: -2.6, z: -24, radius: 2.2 });

    const plazaGroup = new THREE.Group();
    const plazaRingGeo = this._track(new THREE.RingGeometry(2.6, 3.1, 32));
    const plazaRingMat = this._track(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    const plazaRing = new THREE.Mesh(plazaRingGeo, plazaRingMat);
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.y = 0.03;
    plazaGroup.add(plazaRing);
    plazaGroup.position.set(0, 0, -50);
    this.scene.add(plazaGroup);
    this.pockets.push({ kind: "roundabout", group: plazaGroup, x: 0, z: -50, radius: 2.8 });
  }

  resetPockets() {
    this.pockets[0].x = -2.6;
    this.pockets[0].z = -24;
    this.pockets[0].group.position.set(-2.6, 0, -24);
    this.pockets[1].x = 0;
    this.pockets[1].z = -50;
    this.pockets[1].group.position.set(0, 0, -50);
  }

  getPhaseIndex(elapsed) {
    return Math.floor(elapsed / 25) % SPRINT_PHASES.length;
  }

  getPhaseName(elapsed) {
    return SPRINT_PHASES[this.getPhaseIndex(elapsed)].name;
  }

  update(dt, cruiseSpeed, elapsed, playerX, playerVelX, playerZ, cameraShake, prng) {
    this.floorTex.offset.y += (cruiseSpeed * dt) / 15.2;

    let inLounge = false;
    for (const pocket of this.pockets) {
      pocket.z += cruiseSpeed * dt;
      if (pocket.z > 12) {
        pocket.z -= 64;
        if (pocket.kind === "lounge" && prng) {
          pocket.x = prng() < 0.5 ? -2.8 : 2.8;
        }
      }
      pocket.group.position.set(pocket.x, 0, pocket.z);

      if (pocket.kind === "lounge") {
        const dist = Math.hypot(playerX - pocket.x, playerZ - pocket.z);
        if (dist <= pocket.radius) inLounge = true;
      }
    }

    const targetPhase = SPRINT_PHASES[this.getPhaseIndex(elapsed)];
    const lerpRate = Math.min(1, dt * 1.4);
    this.scene.background.lerp(this._tmpColor.setHex(targetPhase.bg), lerpRate);
    this.scene.fog.color.lerp(this._tmpColor.setHex(targetPhase.fog), lerpRate);
    this.dirLight.color.lerp(this._tmpColor.setHex(targetPhase.keyColor), lerpRate);
    this.hemiLight.color.lerp(this._tmpColor.setHex(targetPhase.hemiSky), lerpRate);
    this.hemiLight.groundColor.lerp(this._tmpColor.setHex(targetPhase.hemiGround), lerpRate);
    this.rimLight.color.lerp(this._tmpColor.setHex(targetPhase.rimColor), lerpRate);

    for (const mat of this.shaftMaterials) {
      mat.opacity += (targetPhase.shaftOpacity - mat.opacity) * lerpRate;
    }

    const targetCamX = playerX * 0.3;
    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 6);
    this.camera.position.y = this.baseCamPos.y;
    this.camera.position.z = this.baseCamPos.z;

    if (cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * cameraShake * 0.65;
      this.camera.position.y += (Math.random() - 0.5) * cameraShake * 0.45;
    }

    this.camera.lookAt(playerX * 0.18, this.baseLookAt.y, this.baseLookAt.z);
    this.camera.rotation.z = -playerVelX * 0.0055;

    return { inLounge, phaseName: targetPhase.name };
  }

  dispose() {
    for (const item of this.disposables) {
      if (item && typeof item.dispose === "function") item.dispose();
    }
    this.disposables = [];
  }
}