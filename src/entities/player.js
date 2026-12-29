import * as THREE from "three";

class InternFaceCanvas {
  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.currentMood = "";
    this.draw("chill");
  }

  draw(mood) {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    const ctx = this.ctx;

    ctx.fillStyle = "#ffd7ba";
    ctx.fillRect(0, 0, 256, 256);

    if (mood === "sweating") {
      ctx.fillStyle = "rgba(251, 146, 60, 0.22)";
      ctx.fillRect(0, 0, 256, 256);
    } else if (mood === "panic") {
      ctx.fillStyle = "rgba(244, 63, 94, 0.26)";
      ctx.fillRect(0, 0, 256, 256);
    }

    ctx.strokeStyle = "#0f172a";
    ctx.fillStyle = "#0f172a";
    ctx.lineCap = "round";

    if (mood === "chill") {
      ctx.fillRect(34, 86, 78, 42);
      ctx.fillRect(144, 86, 78, 42);
      ctx.fillRect(112, 98, 32, 10);
      ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
      ctx.fillRect(42, 92, 26, 10);
      ctx.fillRect(152, 92, 26, 10);

      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(128, 152, 34, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (mood === "sweating") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(82, 106, 25, 0, Math.PI * 2);
      ctx.arc(174, 106, 25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(84, 108, 10, 0, Math.PI * 2);
      ctx.arc(172, 108, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(52, 74);
      ctx.lineTo(102, 64);
      ctx.moveTo(204, 74);
      ctx.lineTo(154, 64);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(86, 174);
      ctx.quadraticCurveTo(106, 160, 128, 174);
      ctx.quadraticCurveTo(150, 188, 170, 174);
      ctx.stroke();

      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(216, 44);
      ctx.quadraticCurveTo(234, 76, 216, 92);
      ctx.quadraticCurveTo(198, 76, 216, 44);
      ctx.fill();
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(80, 104, 29, 0, Math.PI * 2);
      ctx.arc(176, 104, 29, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(80, 104, 7, 0, Math.PI * 2);
      ctx.arc(176, 104, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(46, 72);
      ctx.lineTo(102, 54);
      ctx.moveTo(210, 72);
      ctx.lineTo(154, 54);
      ctx.stroke();

      ctx.fillStyle = "#7f1d1d";
      ctx.beginPath();
      ctx.ellipse(128, 182, 30, 36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(36, 66, 11, 0, Math.PI * 2);
      ctx.arc(220, 62, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}

export class InternPlayer {
  constructor(scene, gradientMap, playerZ = 3.4) {
    this.scene = scene;
    this.z = playerZ;
    this.disposables = [];
    this.face = new InternFaceCanvas();
    this.group = new THREE.Group();
    this.group.position.set(0, 0, playerZ);
    this.rigBody = new THREE.Group();
    this.group.add(this.rigBody);

    this._buildRig(gradientMap);
    this.scene.add(this.group);
  }

  _track(obj) {
    this.disposables.push(obj);
    return obj;
  }

  _addOutlinedMesh(parent, geo, mat, scale = 1.07) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    parent.add(mesh);

    const outline = new THREE.Mesh(geo, this.outlineMat);
    outline.scale.setScalar(scale);
    mesh.add(outline);
    return mesh;
  }

  _buildRig(gradientMap) {
    this.outlineMat = this._track(new THREE.MeshBasicMaterial({ color: 0x090612, side: THREE.BackSide }));

    const baseGeo = this._track(new THREE.CylinderGeometry(0.66, 0.72, 0.14, 18));
    const baseMat = this._track(new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap }));
    const basePlate = this._addOutlinedMesh(this.group, baseGeo, baseMat, 1.06);
    basePlate.position.y = 0.14;

    this.torsoMat = this._track(new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap }));
    const torsoGeo = this._track(new THREE.BoxGeometry(0.76, 0.78, 0.44));
    const torso = this._addOutlinedMesh(this.rigBody, torsoGeo, this.torsoMat);
    torso.position.y = 0.76;

    const tieGeo = this._track(new THREE.BoxGeometry(0.14, 0.48, 0.06));
    const tieMat = this._track(new THREE.MeshToonMaterial({ color: 0xf43f5e, gradientMap }));
    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.set(0, 0.8, 0.24);
    this.rigBody.add(tie);

    const skinMat = this._track(new THREE.MeshToonMaterial({ color: 0xffd7ba, gradientMap }));
    const faceMat = this._track(new THREE.MeshToonMaterial({ map: this.face.texture, gradientMap }));
    const headGeo = this._track(new THREE.BoxGeometry(0.74, 0.72, 0.68));
    const head = new THREE.Mesh(headGeo, [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]);
    head.position.y = 1.58;
    head.castShadow = true;
    const headOutline = new THREE.Mesh(headGeo, this.outlineMat);
    headOutline.scale.setScalar(1.06);
    head.add(headOutline);
    this.rigBody.add(head);

    const hairGeo = this._track(new THREE.BoxGeometry(0.8, 0.24, 0.74));
    const hairMat = this._track(new THREE.MeshToonMaterial({ color: 0x1e1b4b, gradientMap }));
    const hair = this._addOutlinedMesh(this.rigBody, hairGeo, hairMat);
    hair.position.set(0, 1.94, -0.02);

    const bandGeo = this._track(new THREE.BoxGeometry(0.84, 0.1, 0.14));
    const bandMat = this._track(new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap }));
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.set(0, 2.02, 0);
    this.rigBody.add(band);

    const armGeo = this._track(new THREE.BoxGeometry(0.2, 0.52, 0.2));
    const leftArm = this._addOutlinedMesh(this.rigBody, armGeo, this.torsoMat);
    leftArm.position.set(-0.5, 0.76, 0.05);

    const rightArm = this._addOutlinedMesh(this.rigBody, armGeo, this.torsoMat);
    rightArm.position.set(0.5, 0.78, 0.18);
    rightArm.rotation.x = -0.55;

    const mugGeo = this._track(new THREE.CylinderGeometry(0.14, 0.11, 0.26, 12));
    const mugMat = this._track(new THREE.MeshToonMaterial({ color: 0xfef3c7, gradientMap }));
    const mug = this._addOutlinedMesh(this.rigBody, mugGeo, mugMat, 1.1);
    mug.position.set(0.52, 0.68, 0.44);
  }

  setMood(mood) {
    this.face.draw(mood);
  }

  update(x, velX, elapsed, hitFlashTimer) {
    this.group.position.x = x;
    const lean = -velX * 0.042;
    this.rigBody.rotation.z += (lean - this.rigBody.rotation.z) * 0.22;
    this.rigBody.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.055;

    if (hitFlashTimer > 0) {
      this.torsoMat.emissive.setHex(0xef4444);
      this.torsoMat.emissiveIntensity = 0.7;
    } else {
      this.torsoMat.emissive.setHex(0x000000);
      this.torsoMat.emissiveIntensity = 0;
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.face.dispose();
    for (const item of this.disposables) {
      if (item && typeof item.dispose === "function") item.dispose();
    }
    this.disposables = [];
  }
}