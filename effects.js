// Sand, water, wind, rainbow trails, sparkles and instanced confetti/fireworks around the runner.
// Everything here stays where it was made on the beach, so it slides past at the speed of the road.
"use strict";
function makeEffects(scene) {
  const SAND = ['#ffe9cf', '#f9d3b0', '#f2bd98'], WATER = ['#ffffff', '#a9ecf5', '#6fcfe8'], WIND = ['#ffffff', '#fff0fa'], STARS = ['#ffe27a', '#ffffff', '#ffc3dd'];
  const RAINBOW = ['#ff6b9e', '#ffbe4f', '#ffe866', '#6ce09a', '#6bc6ff', '#c299ff'];
  const r = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
  const dummy = new THREE.Object3D(), color = new THREE.Color(), scaleV = new THREE.Vector3();
  const pool = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); mesh.setColorAt(i, color.set('#ffffff')); }
    scene.add(mesh);
    return mesh;
  };
  const N = 220, balls = pool(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial(), N);
  const bits = Array.from({ length: N }, () => ({ life: 0, gone: true }));
  let next = 0, aliveBalls = 0;
  function add(dist, x, y, z, vx, vy, vz, size, life, colors, { fall = 5, grow = 0, thin = 0 } = {}) {
    const i = next++ % N;
    if (bits[i].gone) aliveBalls++;
    bits[i] = { at: dist - z, x, y, z: 0, vx, vy, vz, size, life, full: life, fall, grow, thin, gone: false };
    balls.setColorAt(i, color.set(any(colors)));
    balls.instanceColor.needsUpdate = true;
  }

  // Batched confetti & firework petals: 1 single draw call instead of 90 separate meshes.
  const C = 140, chipMesh = pool(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), C);
  const chips = Array.from({ length: C }, () => ({ life: 0, gone: true }));
  let nextChip = 0, aliveChips = 0;
  function addChip(dist, x, y, z, vx, vy, vz, size, life, c, fall = 8) {
    const i = nextChip++ % C;
    if (chips[i].gone) aliveChips++;
    chips[i] = { at: dist - z, x, y, z: 0, vx, vy, vz, size, life, full: life, fall, rx: r(0, 6), ry: r(0, 6), vr: r(4, 10), gone: false };
    chipMesh.setColorAt(i, color.set(c));
    chipMesh.instanceColor.needsUpdate = true;
  }

  // Footprints: a sole and a heel.
  const oval = (y, w, h) => new THREE.Shape().absellipse(0, y, w, h, 0, Math.PI * 2);
  const flat = opacity => new THREE.MeshBasicMaterial({ color: '#c98563', transparent: true, opacity, depthWrite: false });
  const P = 48, printMesh = pool(new THREE.ShapeGeometry([oval(0.07, 0.085, 0.125), oval(-0.13, 0.065, 0.07)], 8).rotateX(-Math.PI / 2), flat(0.45), P);
  const prints = Array.from({ length: P }, () => null);
  let nextPrint = 0, printsDirty = false;
  const print = (dist, x, z, long = 1, turn = 0) => { prints[nextPrint++ % P] = { at: dist - z, x, long, turn }; printsDirty = true; };

  const rings = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.visible = false; scene.add(m);
    return { m, life: 0 };
  });
  let nextRing = 0;
  function ring(dist, x, size, life, c, y = 0.1, z = 0) {
    const g = rings[nextRing++ % rings.length];
    Object.assign(g, { at: dist - z, size, life, full: life, y }); g.m.position.set(x, y, z); g.m.material.color.set(c);
  }

  let rainbowI = 0;
  const api = {
    kick(dist, x, side, speed, vx, wet) {
      const k = Math.min(1.2, speed / 5), away = -vx * 0.16;
      for (let i = 0; i < (wet ? 8 : 6); i++) add(dist, x + side + r(-0.06, 0.06), 0.06, r(0.25, 0.45), away + r(-0.5, 0.5) + side * 1.2, r(0.8, wet ? 3 : 2) * k, r(0.2, 1.1) * k, r(0.03, 0.065), r(0.3, 0.5), wet ? WATER : SAND, { fall: 7 });
      if (wet) ring(dist, x + side, 0.65, 0.45, '#ffffff');
      else add(dist, x + side, 0.09, r(0.3, 0.5), away * 0.6 + side * 0.8, 0.45 * k, 0.3, r(0.07, 0.11), r(0.45, 0.65), SAND, { fall: 0.4, grow: 1.1 });
    },
    print,
    splash(dist, x, z, size = 1.6) {
      ring(dist, x, size, 0.6, '#ffffff', 0.12, z);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        add(dist, x + Math.cos(a) * 0.3, 0.1, z + Math.sin(a) * 0.3, Math.cos(a) * 2.2, r(1.4, 3.6), Math.sin(a) * 1.8, r(0.06, 0.13), r(0.45, 0.75), WATER, { fall: 6 });
      }
    },
    takeoff(dist, x, wet) {
      const c = wet ? WATER : SAND;
      ring(dist, x, 1.15, 0.45, c[0]);
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; add(dist, x + Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2, Math.cos(a) * 1.9, r(0.5, 1.6), Math.sin(a) * 1.5, r(0.06, 0.11), r(0.35, 0.6), c, { fall: 3, grow: 0.6 }); }
      for (let i = 0; i < 6; i++) add(dist, x + r(-0.55, 0.55), r(0.1, 0.7), r(-0.1, 0.4), 0, r(3, 5), -4.5, 0.02, r(0.25, 0.4), WIND, { fall: 0, thin: 'y' });
    },
    air(dist, x, y) { add(dist, x + r(-0.3, 0.3), y + r(0, 0.5), 0.3, r(-0.2, 0.2), r(-0.3, 0.3), 0, r(0.035, 0.065), r(0.45, 0.75), STARS, { fall: 0.8 }); },
    rainbow(dist, x, y) {
      const c = RAINBOW[rainbowI++ % RAINBOW.length];
      add(dist, x + r(-0.32, 0.32), y + r(0.35, 1.05), 0.35, r(-0.3, 0.3), r(0.2, 0.9), 0.2, r(0.055, 0.095), r(0.45, 0.75), [c], { fall: 0.4, grow: 0.4 });
    },
    land(dist, x, wet, hard) {
      const c = wet ? WATER : SAND, n = hard ? 24 : 18;
      ring(dist, x, 1.7, 0.5, c[0]); ring(dist, x, 1.0, 0.35, '#ffffff');
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = r(1.8, 3.2); add(dist, x + Math.cos(a) * 0.25, 0.08, Math.sin(a) * 0.25, Math.cos(a) * s, r(0.5, wet ? 3.2 : 1.8), Math.sin(a) * s * 0.7, r(0.06, 0.13), r(0.4, 0.7), c, { fall: 4, grow: 0.7 }); }
    },
    duck(dist, x, wet) {
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) add(dist, x + s * 0.3, 0.08, r(-0.2, 0.3), s * r(1.2, 3), r(0.5, 1.7), r(-0.5, 0.8), r(0.06, 0.12), r(0.35, 0.6), wet ? WATER : SAND, { fall: 4, grow: 0.6 });
    },
    slide(dist, x, height, wet) {
      for (const s of [-1, 1]) {
        add(dist, x + s * 0.24, 0.07, 0.15, s * r(0.7, 1.8), r(0.7, 1.8), r(0, 0.8), r(0.04, 0.09), r(0.3, 0.5), wet ? WATER : SAND, { fall: 5, grow: 0.5 });
        if (!wet) print(dist, x + s * 0.18, 0.1, 1.5);
      }
      if (Math.random() < 0.6) add(dist, x + r(-0.7, 0.7), height + r(0.05, 0.5), -1.6, 0, 0, 5, 0.018, 0.35, WIND, { fall: 0, thin: 'z' });
    },
    burst(dist, x, y, count = 12, colors = ['#ffc61a', '#ffe680', '#ffffff'], force = 3) {
      const big = force > 4;
      for (let i = 0; i < count; i++) {
        addChip(dist, x, y, 0, r(-force, force) * 0.75, r(0.35, 1.15) * force, r(-force, force * 0.3) * 0.4, big ? 0.2 : 0.12, r(0.4, 0.8) * (big ? 3.2 : 1), any(colors), big ? 5.5 : 8.5);
      }
      if (!big) ring(dist, x, 1.0, 0.35, colors[0], Math.max(0.15, y * 0.4));
    },
    firework(dist, x, y, z, colorHex) {
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * Math.PI * 2, el = r(-0.4, 0.4), sp = r(3.4, 5.2);
        add(dist, x, y, z, Math.cos(a) * sp, Math.sin(a) * sp + el * 2, r(-1.2, 1.2), r(0.08, 0.15), r(0.75, 1.25), [colorHex, '#ffffff', '#ffe88a'], { fall: 3.2 });
      }
      for (let i = 0; i < 8; i++) {
        addChip(dist, x, y, z, r(-3.5, 3.5), r(0.5, 4.0), r(-1.5, 1.5), 0.18, r(1.1, 1.8), colorHex, 3.5);
      }
    },
    clear() {
      for (const b of bits) { b.life = 0; b.gone = true; }
      for (const c of chips) { c.life = 0; c.gone = true; }
      aliveBalls = aliveChips = 0;
      for (let i = 0; i < N; i++) balls.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0));
      for (let i = 0; i < C; i++) chipMesh.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0));
      balls.instanceMatrix.needsUpdate = chipMesh.instanceMatrix.needsUpdate = true;
      prints.fill(null); printsDirty = true;
      for (const g of rings) { g.life = 0; g.m.visible = false; }
    },
    tick(dt, dist) {
      if (aliveBalls > 0) {
        bits.forEach((b, i) => {
          if (b.gone) return;
          b.life -= dt;
          if (b.life <= 0) { b.gone = true; aliveBalls--; balls.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); return; }
          b.vy -= b.fall * dt;
          const drag = Math.exp(-dt * (b.thin ? 0 : 1.6)); b.vx *= drag; b.vz *= drag;
          b.x += b.vx * dt; b.y = Math.max(0.03, b.y + b.vy * dt); b.z += b.vz * dt;
          const left = b.life / b.full, s = b.size * (1 + b.grow * (1 - left)) * Math.min(1, left * 2.2);
          dummy.position.set(b.x, b.y, dist - b.at + b.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(s, b.thin === 'y' ? s * 14 : s, b.thin === 'z' ? s * 30 : s);
          dummy.updateMatrix(); balls.setMatrixAt(i, dummy.matrix);
        });
        balls.instanceMatrix.needsUpdate = true;
      }
      if (aliveChips > 0) {
        chips.forEach((c, i) => {
          if (c.gone) return;
          c.life -= dt;
          if (c.life <= 0) { c.gone = true; aliveChips--; chipMesh.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); return; }
          c.vy = Math.max(-2.6, c.vy - c.fall * dt);
          c.x += c.vx * dt; c.y = Math.max(0.05, c.y + c.vy * dt); c.z += c.vz * dt;
          c.rx += c.vr * dt; c.ry += c.vr * 0.7 * dt;
          const s = c.size * Math.min(1, c.life / c.full * 2.2);
          dummy.position.set(c.x, c.y, dist - c.at + c.z);
          dummy.rotation.set(c.rx, c.ry, 0);
          dummy.scale.set(s, s * 0.7, s);
          dummy.updateMatrix(); chipMesh.setMatrixAt(i, dummy.matrix);
        });
        chipMesh.instanceMatrix.needsUpdate = true;
      }
      if (printsDirty) {
        let anyVisible = false;
        prints.forEach((p, i) => {
          const z = p && dist - p.at;
          if (!p || z > 7) { printMesh.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); return; }
          anyVisible = true;
          printMesh.setMatrixAt(i, dummy.matrix.makeRotationY(p.turn).scale(scaleV.set(1, 1, p.long)).setPosition(p.x, 0.022, z));
        });
        printMesh.instanceMatrix.needsUpdate = true;
        printsDirty = anyVisible;
      }
      for (const g of rings) {
        if (g.life <= 0) continue;
        g.life -= dt; g.m.visible = g.life > 0;
        if (g.life <= 0) continue;
        const left = g.life / g.full;
        g.m.position.y = g.y || 0.1;
        g.m.position.z = dist - g.at; g.m.scale.setScalar(0.2 + g.size * (1 - left * left)); g.m.material.opacity = left * 0.78;
      }
    },
  };
  return api;
}
