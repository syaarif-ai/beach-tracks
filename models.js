// Swaps the simple shapes for our Blender models (made by art/*.py). The children still move with the skeleton of Kenney's CC0 models. If a file fails to load, the shape stays.
import { GLTFLoader } from './lib/three-addons/GLTFLoader.js';
const loader = new GLTFLoader();
const load = path => loader.loadAsync(`./lib/models/${path}.glb`);

function place(parent, obj, x, y = 0, z = 0, turn = 0) {
  obj.position.set(x, y, z);
  obj.rotation.y = turn;
  parent.add(obj);
  return obj;
}

const BRIGHT = 1.3; // the sun is behind the runners, so their faces need a little more light
const headAnchors = [null, null];
const torsoAnchors = [null, null];
const sajadahAnchors = [null, null];
const gearAnims = [null, null];

// Cached procedural textile CanvasTextures for richer presents (sarung, baju koko, flying sajadah).
const texCache = {};
function makeCanvasTex(key, w, h, draw, repeatX = 1, repeatY = 1) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache[key] = t;
  return t;
}
function makeSarungTex() {
  return makeCanvasTex('sarung', 256, 256, (g, w, h) => {
    g.fillStyle = '#0f766e'; g.fillRect(0, 0, w, h);
    // Horizontal woven emerald/deep-teal/gold bands
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = (y / 32) % 2 ? '#115e59' : '#0d9488';
      g.fillRect(0, y, w, 16);
    }
    // Checkered Indonesian kotak-kotak accent stripes
    for (let i = 0; i < w; i += 64) {
      g.fillStyle = 'rgba(250,204,21,0.55)'; g.fillRect(i, 0, 8, h);
      g.fillStyle = 'rgba(254,243,199,0.5)'; g.fillRect(i + 24, 0, 5, h);
      g.fillStyle = 'rgba(136,19,55,0.42)'; g.fillRect(i + 42, 0, 6, h);
    }
    for (let y = 0; y < h; y += 64) {
      g.fillStyle = 'rgba(250,204,21,0.68)'; g.fillRect(0, y + 6, w, 6);
      g.fillStyle = 'rgba(254,243,199,0.45)'; g.fillRect(0, y + 34, w, 5);
    }
    // Crisp top/bottom gold tumpal border lines
    g.fillStyle = '#facc15'; g.fillRect(0, 12, w, 7); g.fillRect(0, h - 19, w, 7);
    g.fillStyle = '#881337'; g.fillRect(0, 22, w, 4); g.fillRect(0, h - 26, w, 4);
  });
}
function makeKokoTex() {
  return makeCanvasTex('koko', 256, 256, (g, w, h) => {
    g.fillStyle = '#faf7f0'; g.fillRect(0, 0, w, h);
    // Subtle woven ivory linen texture
    g.fillStyle = 'rgba(212,175,55,0.06)';
    for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
    // Ornate golden vertical bordir (Islamic geometric diamond embroidery)
    const drawBordir = cx => {
      g.fillStyle = '#d4af37'; g.fillRect(cx - 10, 0, 2, h); g.fillRect(cx + 8, 0, 2, h);
      for (let y = 8; y < h; y += 28) {
        g.fillStyle = '#d4af37';
        g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + 6, y + 10); g.lineTo(cx, y + 20); g.lineTo(cx - 6, y + 10); g.closePath(); g.fill();
        g.fillStyle = '#fff9e6';
        g.beginPath(); g.arc(cx, y + 10, 2.5, 0, Math.PI * 2); g.fill();
      }
    };
    drawBordir(102); drawBordir(154);
    // Lower embroidered hem band
    g.fillStyle = '#d4af37'; g.fillRect(0, h - 22, w, 6);
    g.fillStyle = '#0f766e'; g.fillRect(0, h - 14, w, 3);
  });
}
function makeSajadahTex() {
  return makeCanvasTex('sajadah', 512, 512, (g, w, h) => {
    // Rich emerald-teal woven field
    g.fillStyle = '#0f766e'; g.fillRect(0, 0, w, h);
    // Subtle rug weave lines
    g.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
    // Outer gold border
    g.strokeStyle = '#facc15'; g.lineWidth = 24; g.strokeRect(20, 20, w - 40, h - 40);
    // Burgundy inner carpet frame
    g.strokeStyle = '#881337'; g.lineWidth = 30; g.strokeRect(52, 52, w - 104, h - 104);
    // Repeating geometric diamond studs inside burgundy border
    g.fillStyle = '#fef3c7';
    for (let k = 80; k < w - 60; k += 44) {
      for (const [dx, dy] of [[k, 52], [k, h - 52], [52, k], [w - 52, k]]) {
        g.beginPath(); g.moveTo(dx, dy - 7); g.lineTo(dx + 7, dy); g.lineTo(dx, dy + 7); g.lineTo(dx - 7, dy); g.closePath(); g.fill();
      }
    }
    // Inner cream-and-gold double hairline
    g.strokeStyle = '#facc15'; g.lineWidth = 8; g.strokeRect(80, 80, w - 160, h - 160);
    // Rich crimson inner sanctuary panel behind mihrab
    g.fillStyle = '#7f1d1d'; g.fillRect(96, 96, w - 192, h - 192);
    // Pointed Islamic Mihrab arch pointing toward +Z (bottom of canvas maps to +Z on top face!)
    g.save();
    g.beginPath();
    g.moveTo(136, 128);
    g.lineTo(w - 136, 128);
    g.lineTo(w - 136, 290);
    g.quadraticCurveTo(w - 150, 365, w / 2, 412);
    g.quadraticCurveTo(150, 365, 136, 290);
    g.closePath();
    g.fillStyle = '#0d9488'; g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 10; g.stroke();
    // Hanging golden mosque lantern (fanous) suspended from the pointed mihrab peak (y=412)
    g.strokeStyle = '#facc15'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(w / 2, 412); g.lineTo(w / 2, 365); g.stroke();
    g.fillStyle = '#facc15';
    g.beginPath(); g.moveTo(w / 2 - 26, 355); g.quadraticCurveTo(w / 2, 384, w / 2 + 26, 355); g.closePath(); g.fill();
    g.fillStyle = '#ffe58f';
    g.beginPath(); g.moveTo(w / 2 - 22, 355); g.lineTo(w / 2 + 22, 355); g.lineTo(w / 2 + 16, 305); g.lineTo(w / 2 - 16, 305); g.closePath(); g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#facc15';
    g.fillRect(w / 2 - 18, 297, 36, 9);
    g.restore();
    // Corner arabesque gold rosettes
    for (const [cx, cy] of [[116, 396], [w - 116, 396], [116, 118], [w - 116, 118]]) {
      g.fillStyle = '#facc15';
      g.beginPath(); g.arc(cx, cy, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#881337';
      g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
    }
  });
}

// Builds a cute head accessory sized to the Blender kid's head bone (from art/kids.py: HC=[0,0.503,0], head joint=[0,0.34325,-0.00236], HR=[0.166,0.158,0.155]).
function buildHeadPart(add, hatId, topY, eyeY, faceZ) {
  if (hatId === 'sunnies') {
    // Girl: sculpted cat-eye pastel pink frames with pearl studs & glossy sheen lenses
    const rimShape = new THREE.Shape();
    rimShape.moveTo(-0.072, 0.002);
    rimShape.bezierCurveTo(-0.076, 0.056, -0.025, 0.068, 0.042, 0.055);
    rimShape.bezierCurveTo(0.088, 0.046, 0.086, -0.036, 0.038, -0.054);
    rimShape.bezierCurveTo(-0.015, -0.072, -0.07, -0.045, -0.072, 0.002);
    const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }).translate(0, 0, -0.009);
    const lensGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.012, bevelEnabled: false }).scale(0.84, 0.82, 1).translate(0, 0, -0.006);
    for (const s of [-1, 1]) {
      add(rimGeo, '#ff69a6', s * 0.07, eyeY, faceZ, 0, -s * 0.14, 0, s, 1, 1);
      const lens = add(lensGeo, '#4c265e', s * 0.07, eyeY, faceZ + 0.007, 0, -s * 0.14, 0, s, 1, 1, '#261133');
      lens.material.transparent = true; lens.material.opacity = 0.86;
      add(new THREE.BoxGeometry(0.034, 0.011, 0.006), '#ffe9fa', s * 0.084, eyeY + 0.02, faceZ + 0.016, 0, -s * 0.14, 0.52);
      add(new THREE.SphereGeometry(0.012, 8, 6), '#fff7d6', s * 0.132, eyeY + 0.038, faceZ + 0.006);
      add(new THREE.BoxGeometry(0.018, 0.016, 0.17), '#ff85b3', s * 0.14, eyeY + 0.012, faceZ - 0.08, 0, -s * 0.15, 0);
    }
    add(new THREE.TorusGeometry(0.028, 0.009, 6, 12, Math.PI), '#ffd24d', 0, eyeY + 0.004, faceZ + 0.008, 0, 0, 0, 1, 0.8, 1, '#5a3b00');
  } else if (hatId === 'shades') {
    // Boy: curved wrap-around sporty visor shades with metallic cyan brow & diagonal shine
    const visorGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.074, 20, 1, true, -0.78, 1.56);
    const vMesh = add(visorGeo, '#141e30', 0, eyeY + 0.004, 0.002, 0, 0, 0, 1, 1, 1, '#081526');
    vMesh.material.side = THREE.DoubleSide;
    const browGeo = new THREE.CylinderGeometry(0.174, 0.174, 0.018, 20, 1, true, -0.82, 1.64);
    const bMesh = add(browGeo, '#38bdf8', 0, eyeY + 0.038, 0.002, 0, 0, 0, 1, 1, 1, '#0a4b73');
    bMesh.material.side = THREE.DoubleSide;
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.068, 0.014, 0.01), '#b8f0ff', s * 0.066, eyeY + 0.014, faceZ + 0.009, 0, -s * 0.25, 0.42);
      add(new THREE.BoxGeometry(0.022, 0.024, 0.17), '#1d4ed8', s * 0.146, eyeY + 0.016, faceZ - 0.082, 0, -s * 0.14, 0);
    }
  } else if (hatId === 'tiara') {
    // Girl: golden filigree arched crown with pink heart centerpiece gem & crystal pearl tips
    add(new THREE.TorusGeometry(0.156, 0.014, 8, 24, Math.PI * 1.18), '#ffd84d', 0, topY - 0.026, 0.012, Math.PI / 2 - 0.1, 0, -Math.PI * 0.09, 1, 1, 1, '#664a00');
    for (const [ang, h, gem] of [[-0.68, 0.072, '#7de2ff'], [-0.34, 0.108, '#ff90c2'], [0, 0.142, '#ff4d94'], [0.34, 0.108, '#ff90c2'], [0.68, 0.072, '#7de2ff']]) {
      const px = Math.sin(ang) * 0.152, pz = Math.cos(ang) * 0.152 + 0.01;
      add(new THREE.ConeGeometry(0.028, h, 6), '#ffe066', px, topY - 0.02 + h * 0.5, pz, 0.08, ang, 0, 1, 1, 0.48, '#664a00');
      add(new THREE.TorusGeometry(0.024, 0.005, 6, 12), '#ffd84d', px, topY - 0.01 + h * 0.25, pz + 0.008, 0, ang, 0, 1, 1, 1, '#664a00');
      add(new THREE.OctahedronGeometry(ang === 0 ? 0.032 : 0.021, 0), gem, px, topY - 0.004 + h * 0.36, pz + 0.018, 0, ang, 0, 1, 1.15, 0.65);
      add(new THREE.SphereGeometry(0.015, 8, 6), '#fff9f2', px, topY - 0.012 + h, pz + 0.006);
    }
  } else if (hatId === 'crown') {
    // Boy: scalloped royal gold crown with plush crimson velvet inner dome & jeweled bezel band
    add(new THREE.SphereGeometry(0.118, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#b91c1c', 0, topY + 0.032, 0.005, -0.08, 0, 0, 1, 0.82, 1);
    add(new THREE.CylinderGeometry(0.138, 0.116, 0.1, 22), '#ffcb2e', 0, topY + 0.022, 0.005, -0.08, 0, 0, 1, 1, 1, '#5a3600');
    add(new THREE.TorusGeometry(0.122, 0.012, 8, 22), '#ffd84d', 0, topY - 0.022, 0.002, Math.PI / 2 - 0.08, 0, 0, 1, 1, 1, '#5a3600');
    const gems = ['#3b82f6', '#10b981', '#ef4444', '#38bdf8', '#f59e0b', '#a855f7'];
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2;
      const px = Math.sin(a) * 0.132, pz = Math.cos(a) * 0.132 + 0.005;
      add(new THREE.ConeGeometry(0.034, 0.088, 6), '#ffd84d', px, topY + 0.098, pz, 0, 0, 0, 1, 1, 1, '#5a3600');
      add(new THREE.SphereGeometry(0.02, 8, 6), '#fff6c7', px, topY + 0.145, pz);
      add(new THREE.OctahedronGeometry(0.018, 0), gems[k], Math.sin(a) * 0.134, topY + 0.022, Math.cos(a) * 0.134 + 0.005, 0, a, 0, 1, 1.1, 0.6);
    }
    add(new THREE.SphereGeometry(0.022, 8, 6), '#ffd84d', 0, topY + 0.128, 0.005, 0, 0, 0, 1, 1, 1, '#5a3600');
  } else if (hatId === 'peci') {
    // Special boy set: sculpted oval boat-shaped Indonesian velvet songkok with center crease, gold trim & crescent pin
    const peciGeo = new THREE.CylinderGeometry(0.156, 0.168, 0.132, 28, 6);
    const pp = peciGeo.attributes.position;
    for (let k = 0; k < pp.count; k++) {
      const px = pp.getX(k) * 0.97;
      let py = pp.getY(k);
      const pz = pp.getZ(k) * 1.13;
      if (py > 0.02) py -= 0.014 * Math.exp(-Math.pow(px / 0.04, 2)) * ((py - 0.02) / 0.046);
      pp.setXYZ(k, px, py, pz);
    }
    peciGeo.computeVertexNormals();
    add(peciGeo, '#181824', 0, topY + 0.014, 0.002, -0.1, 0, 0);
    // Woven gold rim band + tiny filigree studs
    add(new THREE.TorusGeometry(0.166, 0.008, 6, 26), '#d4af37', 0, topY - 0.046, -0.004, Math.PI / 2 - 0.1, 0, 0, 0.97, 1.13, 1, '#5a3b00');
    add(new THREE.TorusGeometry(0.155, 0.005, 6, 26), '#facc15', 0, topY + 0.068, 0.008, Math.PI / 2 - 0.1, 0, 0, 0.97, 1.13, 1, '#5a3b00');
    for (let k = -2; k <= 2; k++) add(new THREE.SphereGeometry(0.0065, 6, 5), '#facc15', k * 0.052, topY - 0.042, 0.184, 0, 0, 0, 1, 1, 0.6, '#5a3b00');
    // Tiny gold crescent emblem pin on the front-left
    add(new THREE.TorusGeometry(0.02, 0.0055, 6, 14, Math.PI * 1.4), '#ffd24d', -0.082, topY + 0.012, 0.172, 0, -0.45, Math.PI * 0.7, 1, 1, 1, '#664a00');
  }
}

// Builds non-overlapping torso accessories (neck/waist/back) sized to JOINT['torso'] = [0, 0.17625, -0.02875].
function buildTorsoPart(parent, addTo, itemId, anim) {
  if (itemId === 'lei') {
    // Girl: tropical hibiscus garland with multi-petal sculpted blossoms & green leaf accents
    const R = 0.11, cy = 0.132, cz = 0.015, tilt = 0.42;
    addTo(parent, new THREE.TorusGeometry(R, 0.011, 8, 22), '#22c55e', 0, cy, cz, Math.PI / 2 + tilt);
    const cols = ['#ff5fa2', '#ffe04d', '#ffffff', '#ff8c42', '#b594ff', '#38d9c0'];
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2;
      const fx = Math.cos(a) * R, fy = cy - Math.sin(a) * R * Math.sin(tilt), fz = cz + Math.sin(a) * R * Math.cos(tilt);
      const fg = new THREE.Group();
      fg.position.set(fx, fy, fz);
      fg.lookAt(fx * 2, fy + 0.1, fz * 2);
      const c = cols[k % cols.length];
      for (let p = 0; p < 5; p++) {
        const pa = p / 5 * Math.PI * 2;
        addTo(fg, new THREE.SphereGeometry(0.015, 6, 5), c, Math.cos(pa) * 0.018, Math.sin(pa) * 0.018, 0, 0, 0, pa, 1.2, 0.78, 0.4);
      }
      addTo(fg, new THREE.SphereGeometry(0.009, 6, 5), '#facc15', 0, 0, 0.006);
      if (k % 2 === 0) addTo(fg, new THREE.SphereGeometry(0.018, 6, 4), '#16a34a', 0.022, -0.016, -0.008, 0, 0, -0.5, 1.35, 0.55, 0.25);
      parent.add(fg);
    }
  } else if (itemId === 'wings') {
    // Girl: dual-layered scalloped iridescent fairy butterfly wings with vein ribs & ribbon bow
    const root = new THREE.Group();
    root.position.set(0, 0.118, -0.084);
    parent.add(root);
    for (const s of [-1, 1]) {
      addTo(root, new THREE.ConeGeometry(0.044, 0.084, 8), '#ff6b9e', s * 0.046, 0.01, -0.018, 0, 0, s * Math.PI * 0.5, 1, 1, 0.52);
      addTo(root, new THREE.BoxGeometry(0.018, 0.088, 0.012), '#ff90c2', s * 0.024, -0.046, -0.014, 0.12, 0, -s * 0.3);
    }
    addTo(root, new THREE.OctahedronGeometry(0.024, 0), '#ffd24d', 0, 0.01, -0.024, 0, 0, 0, 1, 1, 0.65, '#664a00');
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.01);
    wingShape.bezierCurveTo(0.06, 0.18, 0.26, 0.23, 0.29, 0.1);
    wingShape.bezierCurveTo(0.3, 0.01, 0.2, -0.02, 0.14, -0.01);
    wingShape.bezierCurveTo(0.22, -0.05, 0.21, -0.18, 0.12, -0.19);
    wingShape.bezierCurveTo(0.04, -0.18, 0.02, -0.06, 0, -0.01);
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 12 }).translate(0, 0, -0.005);
    const innerGeo = wingGeo.clone().scale(0.68, 0.68, 1.3);
    anim.wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      const mesh = addTo(w, wingGeo, '#ff9de0', 0, 0, 0, 0, 0, 0, s, 1, 1, '#5a1848');
      mesh.material.transparent = true; mesh.material.opacity = 0.86; mesh.material.side = THREE.DoubleSide;
      const inner = addTo(w, innerGeo, '#c4a4ff', s * 0.02, 0.005, 0, 0, 0, 0, s, 1, 1, '#3c2566');
      inner.material.transparent = true; inner.material.opacity = 0.72;
      // Glowing gold vein ribs & iridescent spots
      addTo(w, new THREE.BoxGeometry(0.18, 0.007, 0.016), '#ffe58f', s * 0.11, 0.065, 0, 0, 0, s * 0.48, 1, 1, 1, '#664a00');
      addTo(w, new THREE.BoxGeometry(0.14, 0.007, 0.016), '#ffe58f', s * 0.085, -0.055, 0, 0, 0, -s * 0.56, 1, 1, 1, '#664a00');
      addTo(w, new THREE.SphereGeometry(0.03, 8, 6), '#7de2ff', s * 0.19, 0.095, 0, 0, 0, 0, 1.15, 0.9, 0.25, '#0a4b73');
      addTo(w, new THREE.SphereGeometry(0.024, 8, 6), '#fff4fa', s * 0.11, -0.1, 0, 0, 0, 0, 1, 0.95, 0.25);
      w.rotation.y = s * 0.42;
      root.add(w);
      anim.wings.push([w, s]);
    }
  } else if (itemId === 'sash') {
    // Boy: layered crimson-and-navy pirate sash with knotted tie, compass buckle, multi-tier brass spyglass & treasure pouch
    addTo(parent, new THREE.TorusGeometry(0.12, 0.022, 8, 22), '#1e1b2e', 0, 0.054, 0.01, Math.PI / 2, 0, 0, 1.12, 0.96, 1);
    addTo(parent, new THREE.TorusGeometry(0.121, 0.012, 6, 22), '#dc2626', 0, 0.066, 0.01, Math.PI / 2, 0, 0, 1.13, 0.97, 1);
    // Knotted hanging sash tie on left front
    addTo(parent, new THREE.BoxGeometry(0.026, 0.095, 0.012), '#dc2626', 0.095, 0.015, 0.112, -0.1, 0.25, -0.22);
    addTo(parent, new THREE.BoxGeometry(0.026, 0.072, 0.012), '#facc15', 0.095, -0.025, 0.118, -0.1, 0.25, -0.22, 1, 1, 1, '#5a3b00');
    // Gold compass buckle + cyan crystal
    addTo(parent, new THREE.CylinderGeometry(0.032, 0.032, 0.018, 12), '#ffd24d', 0, 0.056, 0.129, Math.PI / 2, 0, 0, 1.1, 1, 1, '#5a3b00');
    addTo(parent, new THREE.OctahedronGeometry(0.018, 0), '#38bdf8', 0, 0.056, 0.14, 0, 0, 0, 1, 1, 0.5, '#0a4b73');
    // Right hip: multi-tier brass spyglass
    const spy = new THREE.Group();
    spy.position.set(-0.15, 0.048, 0.022);
    spy.rotation.set(0.45, 0.15, -0.22);
    addTo(spy, new THREE.CylinderGeometry(0.022, 0.018, 0.06, 10), '#7c3f23', 0, 0.012, 0);
    addTo(spy, new THREE.CylinderGeometry(0.019, 0.015, 0.065, 10), '#ffd24d', 0, -0.038, 0, 0, 0, 0, 1, 1, 1, '#5a3b00');
    addTo(spy, new THREE.CylinderGeometry(0.014, 0.012, 0.048, 10), '#eab308', 0, -0.082, 0, 0, 0, 0, 1, 1, 1, '#5a3b00');
    addTo(spy, new THREE.CylinderGeometry(0.015, 0.015, 0.01, 10), '#7de2ff', 0, -0.106, 0, 0, 0, 0, 1, 1, 1, '#0a4b73');
    parent.add(spy);
    // Left hip: leather treasure pouch overflowing with tiny gold coins
    addTo(parent, new THREE.SphereGeometry(0.036, 8, 6), '#8d4c25', 0.148, 0.04, 0.018, 0, 0, 0, 0.82, 1.05, 0.94);
    for (const [cx, cy] of [[0.144, 0.072], [0.156, 0.074], [0.15, 0.079]]) addTo(parent, new THREE.CylinderGeometry(0.009, 0.009, 0.004, 8), '#ffd24d', cx, cy, 0.02, 0.4, 0, 0.3, 1, 1, 1, '#5a3b00');
  } else if (itemId === 'cape') {
    // Boy: draped royal hero cape with stand collar, golden shoulder clasps, chest chain & 5-point star emblem
    addTo(parent, new THREE.TorusGeometry(0.095, 0.016, 6, 18, Math.PI * 1.15), '#991b1b', 0, 0.158, -0.008, Math.PI / 2 - 0.15, 0, -Math.PI * 0.075);
    for (const s of [-1, 1]) {
      addTo(parent, new THREE.BoxGeometry(0.032, 0.018, 0.13), '#c81e3a', s * 0.07, 0.158, -0.018, 0.08, 0, 0);
      addTo(parent, new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12), '#ffd24d', s * 0.07, 0.15, 0.046, Math.PI / 2, 0, 0, 1, 1, 1, '#5a3b00');
    }
    addTo(parent, new THREE.TorusGeometry(0.07, 0.006, 6, 14, Math.PI), '#ffd24d', 0, 0.15, 0.048, 0.1, 0, Math.PI, 1, 0.45, 1, '#5a3b00');
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.15, -0.078);
    pivot.rotation.x = 0.28;
    const shape = new THREE.Shape();
    shape.moveTo(-0.09, 0); shape.lineTo(0.09, 0);
    shape.bezierCurveTo(0.11, -0.08, 0.14, -0.17, 0.165, -0.26);
    shape.quadraticCurveTo(0, -0.28, -0.165, -0.26);
    shape.bezierCurveTo(-0.14, -0.17, -0.11, -0.08, -0.09, 0);
    const capeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.006);
    addTo(pivot, capeGeo, '#c81e3a', 0, 0, 0);
    addTo(pivot, new THREE.BoxGeometry(0.32, 0.022, 0.016), '#ffd24d', 0, -0.25, 0, 0, 0, 0, 1, 1, 1, '#5a3b00');
    addTo(pivot, new THREE.BoxGeometry(0.305, 0.009, 0.017), '#fef3c7', 0, -0.228, 0);
    // Raised 5-point star emblem on back
    const starS = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.02 : 0.046, a = Math.PI / 2 + k * Math.PI / 5;
      starS[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    starS.closePath();
    addTo(pivot, new THREE.ExtrudeGeometry(starS, { depth: 0.01, bevelEnabled: false }), '#ffd24d', 0, -0.12, -0.014, 0, 0, 0, 1, 1, 1, '#664a00');
    parent.add(pivot);
    anim.cape = pivot;
  } else if (itemId === 'sarung') {
    // Special boy set: flared woven emerald-gold checkered sarung with front tumpal pleat panel
    const sarMat = new THREE.MeshToonMaterial({ map: makeSarungTex(), gradientMap: steps });
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.156, 0.112, 24), sarMat);
    wrap.position.set(0, 0.012, 0.009); wrap.scale.set(1.07, 1, 0.92); wrap.castShadow = !PHONE;
    parent.add(wrap);
    // Overlapping front tumpal pleat panel with gold border
    addTo(parent, new THREE.BoxGeometry(0.068, 0.108, 0.018), '#0d9488', 0.018, 0.012, 0.136, -0.08, 0.12, 0);
    addTo(parent, new THREE.BoxGeometry(0.074, 0.014, 0.02), '#facc15', 0.018, -0.036, 0.14, -0.08, 0.12, 0, 1, 1, 1, '#5a3b00');
    addTo(parent, new THREE.BoxGeometry(0.01, 0.108, 0.02), '#facc15', -0.016, 0.012, 0.138, -0.08, 0.12, 0, 1, 1, 1, '#5a3b00');
    // Folded waist roll lip
    addTo(parent, new THREE.TorusGeometry(0.128, 0.014, 7, 24), '#134e4a', 0, 0.065, 0.009, Math.PI / 2, 0, 0, 1.09, 0.94, 1);
    addTo(parent, new THREE.TorusGeometry(0.13, 0.005, 6, 24), '#facc15', 0, 0.056, 0.009, Math.PI / 2, 0, 0, 1.09, 0.94, 1, '#5a3b00');
  } else if (itemId === 'koko') {
    // Special boy set: tailored ivory baju koko tunic with golden bordir texture, Mandarin V-notch collar & chest pocket
    const kokoMat = new THREE.MeshToonMaterial({ map: makeKokoTex(), gradientMap: steps });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.13, 0.122, 24), kokoMat);
    body.position.set(0, 0.112, 0.011); body.rotation.y = Math.PI; body.scale.set(1.11, 1, 0.96); body.castShadow = !PHONE;
    parent.add(body);
    // Neat tailored shoulder cap rings
    for (const s of [-1, 1]) addTo(parent, new THREE.TorusGeometry(0.044, 0.008, 6, 12), '#d4af37', s * 0.112, 0.148, 0.002, 0, Math.PI / 2, 0, 1, 1, 1, '#5a3b00');
    // Mandarin stand-up collar with gold piping
    addTo(parent, new THREE.CylinderGeometry(0.068, 0.074, 0.028, 20), '#faf7f0', 0, 0.174, 0.014, 0, 0, 0, 1.05, 1, 0.95);
    addTo(parent, new THREE.TorusGeometry(0.068, 0.0055, 6, 22), '#d4af37', 0, 0.186, 0.014, Math.PI / 2, 0, 0, 1.05, 0.95, 1, '#5a3b00');
    // Raised golden front placket + 4 pearl-gold buttons
    addTo(parent, new THREE.BoxGeometry(0.036, 0.104, 0.013), '#d4af37', 0, 0.118, 0.119, -0.18, 0, 0, 1, 1, 1, '#5a3b00');
    addTo(parent, new THREE.BoxGeometry(0.018, 0.098, 0.015), '#fffdf7', 0, 0.118, 0.121, -0.18, 0, 0);
    for (let k = 0; k < 4; k++) addTo(parent, new THREE.SphereGeometry(0.0065, 6, 5), '#facc15', 0, 0.156 - k * 0.022, 0.124 + k * 0.004, 0, 0, 0, 1, 1, 0.7, '#5a3b00');
    // Small embroidered chest pocket with gold edge
    addTo(parent, new THREE.BoxGeometry(0.038, 0.038, 0.009), '#fffdf7', 0.056, 0.118, 0.113, -0.18, 0.35, 0);
    addTo(parent, new THREE.BoxGeometry(0.04, 0.006, 0.011), '#d4af37', 0.056, 0.135, 0.114, -0.18, 0.35, 0, 1, 1, 1, '#5a3b00');
    // Curved lower hem gold trim
    addTo(parent, new THREE.TorusGeometry(0.129, 0.0065, 6, 24), '#d4af37', 0, 0.056, 0.011, Math.PI / 2, 0, 0, 1.12, 0.97, 1, '#5a3b00');
  }
}

// Builds the unrolled, magic-floating prayer mat (sajadah) directly on r.root so the runner sits on it.
function buildSajadah(parent, anim) {
  const root = new THREE.Group();
  root.position.set(0, 0.44, 0.18);
  parent.add(root);

  const W = 1.28, L = 1.92;
  // Single watertight gently-rippled 3D carpet slab (no detached rails or z-fighting)
  const slabGeo = new THREE.BoxGeometry(W, 0.055, L, 10, 1, 14);
  const pos = slabGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const lift = Math.pow(Math.abs(pz) / (L / 2), 2.4) * 0.065 + Math.pow(Math.abs(px) / (W / 2), 2.6) * 0.032;
    pos.setY(i, py + lift);
  }
  slabGeo.computeVertexNormals();
  const topMat = new THREE.MeshToonMaterial({ map: makeSajadahTex(), gradientMap: steps });
  const underMat = new THREE.MeshToonMaterial({ color: '#7f1d1d', gradientMap: steps });
  const goldMat = new THREE.MeshToonMaterial({ color: '#facc15', gradientMap: steps, emissive: '#5a3b00' });
  const slab = new THREE.Mesh(slabGeo, [goldMat, goldMat, topMat, underMat, goldMat, goldMat]);
  slab.castShadow = !PHONE; slab.receiveShadow = !PHONE;
  root.add(slab);

  // Dynamic fluttering golden tassel fringes on front (+Z) and back (-Z) edges
  const makeFringe = edgeZ => {
    const fg = new THREE.Group();
    fg.position.set(0, 0.065, edgeZ);
    for (let k = -4; k <= 4; k++) {
      const tx = k * (W - 0.14) / 8;
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.16, 6), goldMat);
      tassel.rotation.x = Math.PI / 2;
      tassel.position.set(tx, 0, Math.sign(edgeZ) * 0.08);
      fg.add(tassel);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), goldMat);
      bead.position.set(tx, 0, Math.sign(edgeZ) * 0.16);
      fg.add(bead);
    }
    root.add(fg);
    return fg;
  };
  const frontFringe = makeFringe(L / 2);
  const backFringe = makeFringe(-L / 2);

  // Soft glowing magic hover ring/aura beneath the flying sajadah
  const glowMat = new THREE.MeshBasicMaterial({ color: '#2dd4bf', transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.88, 28), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, -0.09, 0);
  glow.scale.set(0.85, 1.25, 1);
  root.add(glow);

  anim.sajadah = { root, frontFringe, backFringe, glow, glowMat };
}

function disposeAnchor(anchor) {
  if (!anchor) return;
  anchor.traverse(o => {
    if (!o.isMesh) return;
    o.geometry?.dispose?.();
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) m?.dispose?.();
  });
  anchor.clear();
}

function attachGear(idx, gear) {
  const headAnchor = headAnchors[idx], torsoAnchor = torsoAnchors[idx];
  disposeAnchor(headAnchor);
  disposeAnchor(torsoAnchor);
  let sajadahAnchor = sajadahAnchors[idx];
  if (!sajadahAnchor && runners[idx]?.root) {
    sajadahAnchor = new THREE.Group();
    sajadahAnchor.name = 'sajadah-anchor';
    runners[idx].root.add(sajadahAnchor);
    sajadahAnchors[idx] = sajadahAnchor;
  }
  disposeAnchor(sajadahAnchor);
  const anim = {};
  gearAnims[idx] = anim;
  if (!gear) return;
  const g = typeof gear === 'string' ? { hat: gear } : gear;
  const addTo = (parent, geo, c, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, glow = null) => {
    const m = new THREE.MeshToonMaterial({ color: c, gradientMap: steps });
    if (glow) m.emissive.set(glow);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.scale.set(sx, sy, sz);
    mesh.castShadow = !PHONE;
    parent.add(mesh);
    return mesh;
  };
  if (headAnchor) {
    const hg = new THREE.Group();
    const topY = 0.315, eyeY = 0.132, faceZ = 0.158;
    const add = (...args) => addTo(hg, ...args);
    for (const id of [g.eye, g.hat].filter(Boolean)) buildHeadPart(add, id, topY, eyeY, faceZ);
    if (hg.children.length) headAnchor.add(hg);
  }
  if (torsoAnchor) {
    const tg = new THREE.Group();
    for (const id of [g.waist, g.shirt, g.neck, g.back].filter(Boolean)) {
      if (id === 'sajadah') continue; // unrolled under runner instead of slung on back
      buildTorsoPart(tg, addTo, id, anim);
    }
    if (tg.children.length) torsoAnchor.add(tg);
  }
  if (sajadahAnchor && g.back === 'sajadah') buildSajadah(sajadahAnchor, anim);
}

async function ownBody(model, file, idx) {
  const parts = (await load(`${PHONE ? 'light' : 'kids'}/${file}`)).scene;
  for (const mesh of ['body-mesh', 'head-mesh']) model.getObjectByName(mesh).removeFromParent();
  for (const part of [...parts.children]) {
    part.position.set(0, 0, 0);
    model.getObjectByName(part.name.replace('part-', '')).add(part);
  }
  model.traverse(o => o.isMesh && o.material.color.setScalar(BRIGHT));
  // Anchors for unlockable presents directly on the head & torso bones
  disposeAnchor(headAnchors[idx]);
  disposeAnchor(torsoAnchors[idx]);
  headAnchors[idx] = null;
  torsoAnchors[idx] = null;
  const headBone = model.getObjectByName('head');
  if (headBone) {
    const anchor = new THREE.Group();
    anchor.name = 'hat-anchor';
    headBone.add(anchor);
    headAnchors[idx] = anchor;
  }
  const torsoBone = model.getObjectByName('torso');
  if (torsoBone) {
    const anchor = new THREE.Group();
    anchor.name = 'torso-anchor';
    torsoBone.add(anchor);
    torsoAnchors[idx] = anchor;
  }
  if (window.equipped) attachGear(idx, window.equipped[idx]);
  const tails = [['tail-left', 1], ['tail-right', -1]].map(([n, s]) => [model.getObjectByName(n), s]).filter(([tail]) => tail);
  const blink = blinker(['eye-left', 'eye-right'].map(n => model.getObjectByName(n)).filter(Boolean));
  let lift = 0, back = 0;
  return dt => {
    blink(dt);
    const run = mode === 'run' && !waiting, ease = 1 - Math.exp(-dt * 10);
    lift += ((jumpT || mode === 'done' ? 0.55 : run ? 0.2 : 0) - lift) * ease;
    back += ((run ? 0.35 : 0) - back) * ease;
    const bounce = run || mode === 'done' ? Math.sin(clock * 25) * 0.13 : Math.sin(clock * 2.4) * 0.04;
    for (const [tail, s] of tails) tail.rotation.set(back, 0, s * (lift + bounce));
    const anim = gearAnims[idx];
    if (anim?.wings) {
      const flap = run || mode === 'done' ? Math.sin(clock * 14) * 0.22 : Math.sin(clock * 3.5) * 0.09;
      for (const [w, s] of anim.wings) w.rotation.y = s * (0.42 + flap);
    }
    if (anim?.cape) {
      const billow = run ? 0.44 + Math.sin(clock * 13) * 0.13 : mode === 'done' ? 0.34 + Math.sin(clock * 9) * 0.08 : 0.24 + Math.sin(clock * 2.5) * 0.04;
      anim.cape.rotation.x = billow;
    }
  };
}
function blinker(eyes) {
  let next = 1 + Math.random() * 3;
  return dt => {
    next -= dt;
    if (next < -0.14) next = 2 + Math.random() * 3;
    for (const eye of eyes) eye.scale.y = next < 0 ? 0.1 : 1;
  };
}

const BEND_ARMS = { sprint: 1.5, crouch: 1.2, jump: 0.5, idle: 0.4, 'emote-yes': 0.3 };
const SWING = 1.15;

async function character(i, name, own) {
  const gltf = await load(`mini/${name}`), model = gltf.scene, r = runners[i];
  const face = await ownBody(model, own, i);
  const height = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
  model.scale.multiplyScalar(RUNNERS[i].height / height);
  model.updateMatrixWorld(true);
  const legs = [['left', -1], ['right', 1]].map(([side, s]) => [model.getObjectByName(`leg-${side}`), s]);
  const hipY = legs[0][0].getWorldPosition(new THREE.Vector3()).y;
  const stride = Math.PI * 2 * SWING * hipY;
  r.stride = stride;
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  r.body.visible = false;
  r.model?.removeFromParent();
  r.root.add(r.model = model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(gltf.animations.map(a => [a.name, mixer.clipAction(a)]));
  actions.sprint.timeScale = 0;
  const arms = [['left', 1], ['right', -1]].map(([side, s]) => ({
    side, s, arm: model.getObjectByName(`arm-${side}`), fore: model.getObjectByName(`fore-${side}`),
    out: new THREE.Vector3(s, 0, 0), moved: model.getObjectByName(`arm-${side}`).quaternion.clone(), follow: 0, dirs: null,
  }));
  const q = new THREE.Quaternion(), back = new THREE.Quaternion(), v = new THREE.Vector3(), seatE = new THREE.Euler();
  let current, bend = 0, low = 1, hoverY = 0, seatBlend = 0;
  r.pose = dt => {
    if (mode === 'pause') return;
    face(dt);
    const sitting = Boolean(window.isRidingSajadah?.(i));
    const entering = Boolean(window.isEnteringMosque?.(i));
    const want = sitting
      ? (mode === 'done' && !entering ? 'emote-yes' : (mode === 'run' && duckT ? 'crouch' : 'idle'))
      : (mode === 'menu' ? (i ? 'emote-yes' : 'idle') : mode === 'done' ? 'emote-yes'
        : duckT ? 'crouch' : jumpT ? 'jump' : 'sprint');
    if (want !== current) {
      actions[current]?.fadeOut(0.12);
      actions[want].reset().fadeIn(0.12).play();
      current = want;
    }
    actions.sprint.time = dist / stride % 1 * actions.sprint.getClip().duration;
    for (const a of arms) a.arm.quaternion.copy(a.moved);
    mixer.update(waiting ? dt * 0.3 : dt);
    const ease = 1 - Math.exp(-dt * 12);
    seatBlend += ((sitting ? 1 : 0) - seatBlend) * ease;
    low += ((duckT && mode === 'run' ? 0.75 : 1) - low) * (1 - Math.exp(-dt * 20));
    model.scale.y = model.scale.x * low;
    if (seatBlend > 0.005) {
      // Smoothly blend animated legs into seated cozy posture flat on the carpet
      for (const [leg, s] of legs) {
        seatE.set(-1.38, -s * 0.42, s * 0.12, 'YXZ');
        leg.quaternion.slerp(q.setFromEuler(seatE), seatBlend);
      }
    }
    if (sitting) {
      const turboOn = mode === 'run' && starT > 0;
      const targetHover = Math.sin(clock * (turboOn ? 7.5 : 3.8)) * 0.045 + (turboOn ? 0.18 : (mode === 'run' && duckT ? -0.14 : 0));
      hoverY += (targetHover - hoverY) * ease;
      const hipDrop = (1 - low) * hipY;
      model.position.y = hoverY + hipDrop;
      const anim = gearAnims[i]?.sajadah;
      if (anim) {
        anim.root.position.y = Math.max(0.28, hipY - 0.11) + hoverY;
        const tiltX = entering ? -0.08 : mode === 'run' ? (turboOn ? -0.12 : jumpT ? -0.18 : duckT ? 0.1 : 0) : 0;
        anim.root.rotation.x += (tiltX - anim.root.rotation.x) * ease;
        const flutterFreq = turboOn ? 24 : (mode === 'run' || entering) ? 14 : 4;
        const flutterAmp = turboOn ? 0.32 : (mode === 'run' || entering) ? 0.16 : 0.06;
        anim.frontFringe.rotation.x = Math.sin(clock * flutterFreq) * flutterAmp;
        anim.backFringe.rotation.x = -Math.sin(clock * flutterFreq + 0.6) * flutterAmp;
        anim.glow.scale.set(0.85 + Math.sin(clock * 6) * 0.06, 1.25 + Math.sin(clock * 6) * 0.08, 1);
        anim.glowMat.color.set(turboOn || entering ? '#ffe03d' : '#2dd4bf');
        anim.glowMat.opacity = turboOn ? 0.62 + Math.sin(clock * 14) * 0.12 : entering ? 0.5 : 0.34;
      }
    } else {
      hoverY += (0 - hoverY) * ease;
      model.position.y = hoverY;
      if (want === 'sprint' && seatBlend < 0.5) for (const [leg, s] of legs) leg.quaternion.slerp(q.setFromAxisAngle(v.set(1, 0, 0), s * SWING * Math.sin(dist / stride * Math.PI * 2)), actions.sprint.getEffectiveWeight());
    }
    bend += (BEND_ARMS[want] - bend) * ease;
    for (const a of arms) {
      a.moved.copy(a.arm.quaternion);
      a.fore.rotation.set(0, -a.s * bend, 0);
      if (mode === 'done' && !entering) a.arm.rotation.set(0, -a.s * turned * 0.45, a.s * (turned * (1.2 + Math.sin(clock * 12) * 0.3) - 0.77));
      else if (sitting && (mode === 'run' || entering)) {
        const turboOn = starT > 0;
        a.arm.rotation.set(turboOn ? -0.35 : -0.18, -a.s * 0.25, a.s * (turboOn ? -0.25 + Math.sin(clock * 10) * 0.08 : -0.58));
      }
      const mirror = mode === 'menu', seen = mode !== 'done' && hands?.[mirror ? (a.side === 'left' ? 'right' : 'left') : a.side];
      if (seen) a.dirs = seen.map(([left, up, front]) => new THREE.Vector3(mirror ? -left : left, up, front).normalize());
      a.follow += ((seen ? 1 : 0) - a.follow) * ease;
      if (!a.dirs || a.follow < 0.01) continue;
      q.setFromUnitVectors(a.out, a.dirs[0]);
      v.copy(a.dirs[1]).applyQuaternion(back.copy(q).invert());
      a.arm.quaternion.slerp(q.premultiply(back.copy(a.arm.parent.quaternion).invert()), a.follow);
      a.fore.quaternion.slerp(q.setFromUnitVectors(a.out, v), a.follow);
    }
  };
}

// Props that don't need shadow casting on phones (big shadow-map draw call savings!)
const NO_PHONE_SHADOW = new Set(['rock', 'grass', 'shell', 'rowboat', 'ship', 'galleon', 'starfish', 'chest', 'barrel']);

async function beach() {
  const all = (await load(PHONE ? 'light/beach' : 'beach')).scene.children;
  const make = name => {
    const obj = pick(all.filter(m => m.name.replace(/-\d$/, '') === name)).clone();
    obj.position.set(0, 0, 0);
    const cast = !PHONE || !NO_PHONE_SHADOW.has(name);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = cast; } });
    return obj;
  };
  for (const p of props) {
    const old = p.obj, name = old.userData.model;
    if (!name) continue;
    p.obj = place(scene, make(name), old.position.x, 0, old.position.z, name === 'palm' ? (old.position.x > 0 ? Math.PI : 0) : Math.random() - 0.5);
    old.removeFromParent();
  }
  for (const [name, near, far, small, large, count, from = 0, to = 6.3, y = 0] of [
    ['rock', 5.5, 14, 0.6, 1.2, 8], ['grass', 4.6, 9, 0.8, 1.2, 12], ['grass', 9, 18, 1.2, 1.9, 14], ['rock', -12, -10, 1.6, 2.4, 4],
    ['chest', 4.8, 7, 1, 1, 2, -0.7, 0.1], ['barrel', 5, 8, 1, 1, 3], ['rowboat', -7.6, -6.2, 1, 1, 2, 0.4, 2.6],
    ['ship', -30, -20, 1, 1, 2, 0.5, 1.2, -0.3], ['galleon', -45, -34, 1, 1, 1, 0.5, 1.2, -0.3],
  ]) for (let i = 0; i < count; i++) {
    const obj = place(scene, make(name), rand(near, far), y, 0, rand(from, to));
    obj.scale.setScalar(rand(small, large));
    addProp(obj, (i + Math.random()) * 90 / count);
  }
  const blenderCastle = make('castle');
  if (typeof window.setBlenderCastle === 'function') window.setBlenderCastle(blenderCastle);
  else {
    castle.clear();
    castle.add(blenderCastle);
    if (typeof decorateCastle === 'function') decorateCastle();
  }

  const sides = (obj, name) => [[obj.getObjectByName(`${name}-left`), 1], [obj.getObjectByName(`${name}-right`), -1]];
  window.gullFlock = (g, lanes = [-1, 0, 1]) => {
    const gulls = lanes.map(l => place(g, make('gull'), l * LANE, GULL_Y));
    g.userData.wings = gulls.flatMap(b => sides(b, 'gull-wing'));
    g.userData.lanes = lanes;
  };
  window.crabs = (g, lanes = [-1, 0, 1]) => {
    g.userData.crabs = lanes.map(l => place(g, make('crab'), l * LANE));
    g.userData.claws = g.userData.crabs.flatMap(c => sides(c, 'crab-claw'));
    g.userData.lanes = lanes;
  };
  window.sandPile = g => { g.add(make('pile')); };
  const puddle = window.softSand;
  window.softSand = (g, lanes) => {
    puddle(g, lanes);
    g.userData.duck = (g.userData.duck || []).map(old => {
      old.removeFromParent();
      return place(g, make('duckling'), old.position.x, old.position.y, old.position.z);
    });
  };
  const gold = all.find(m => m.name === 'coin');
  gold.material = gold.material.clone();
  gold.material.emissive.set('#5a2c00');
  window.coin = (g, y = 0.8, big = false) => {
    const c = place(g, make('coin'), 0, y);
    if (big) c.scale.setScalar(1.65);
    g.userData.spin = c;
  };
}

const failed = e => console.error('Model not loaded:', e);
const KIT = ['character-female-b', 'character-male-f'];
const localHome = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
const useLocalBoy = localHome && Boolean(window.isSpecialBoyName?.(names[1]));
const initialBoy = useLocalBoy ? '../../../home/boy' : 'boy';
window.initialBoyOwn = initialBoy;
const restoreRunner = i => e => { failed(e); runners[i].body.visible = true; };
const dressed = ['girl', initialBoy].map((own, i) =>
  character(i, KIT[i], own).catch(e => {
    if (i === 1 && own !== 'boy') return character(1, KIT[1], 'boy').catch(restoreRunner(1));
    restoreRunner(i)(e);
  })
);
window.dress = (i, own) => dressed[i] = dressed[i].then(() => character(i, KIT[i], own)).catch(failed);
window.applyHatModel = (i, gear) => attachGear(i, gear);
beach().catch(e => {
  failed(e);
  for (const p of props) p.obj.visible = true;
});
if (localHome) import('./home/home.js').catch(() => {});
