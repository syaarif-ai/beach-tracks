// The visual style: sky, sea, dynamic time-of-day mood, light glow and the curved world. The game rules live in index.html.
"use strict";
// Storybook pastel moods. The run blends smoothly from morning -> golden cove -> cotton-candy sunset.
const LOOK = {
  top: '#8fa6f2', mid: '#f3b4dc', low: '#ffe3cf', sun: '#fff6d0', glow: '#8a5a50', sunDir: [-0.34, 0.12, -1], sunSize: 0.13,
  cloud: '#ffffff', cloudShade: '#e6cdf0', cover: 0.46, isle: '#c3b3e6', fog: '#f7cfe0',
  hemiSky: '#fff0fa', hemiGround: '#f0cfc0', hemi: 1.9, light: '#fff0dd', power: 1.6, lightFrom: [7, 13, 5], fill: 0.4, rim: [0.34, 0.26, 0.34],
  deep: '#6a9fe6', shallow: '#8fe8d8', mirror: '#e6d3f5', glitter: 0.5, wet: '#d3a08f',
  sand: '#ffe6cb', speck: '#f5cba9', shine: '#fffaf2', track: '#f7c6a8', hill: ['#a5dcb8', '#bfe6b0', '#c9d8f0'], bloom: 0.3,
};

const MOODS = [
  { at: 0.0, top: '#6fa8f5', mid: '#b7dcfa', low: '#fff1db', sun: '#fff9d6', glow: '#9a7a5c', cloud: '#ffffff', shade: '#d8e6f7', isle: '#a9b8e6', fog: '#e3ecfa', hemiSky: '#f5faff', hemiGround: '#f0d8c4', light: '#fff8e8', deep: '#4c94e6', shallow: '#7ce5d8', mirror: '#d9eeff', sunY: 0.20 },
  { at: 0.5, top: '#7d9df0', mid: '#f6d2c1', low: '#ffebc7', sun: '#fff0b8', glow: '#b07854', cloud: '#fffaf2', shade: '#f0d2db', isle: '#beaed8', fog: '#f8dfd2', hemiSky: '#fff5ec', hemiGround: '#f0cfb8', light: '#ffecd1', deep: '#5a97e0', shallow: '#8ce3cf', mirror: '#f5e2e8', sunY: 0.14 },
  { at: 1.0, top: '#808ee8', mid: '#f3a4d4', low: '#ffd5c2', sun: '#ffe9b8', glow: '#a86464', cloud: '#fff2f7', shade: '#dec2ed', isle: '#b8a2de', fog: '#f5c7dc', hemiSky: '#ffecf7', hemiGround: '#e8c4be', light: '#ffe3cc', deep: '#6a8ee0', shallow: '#a8d5e5', mirror: '#f0cde8', sunY: 0.09 },
];

// Every model curves down with distance, like a small planet. Shadow cameras are flat, so they are skipped.
const BEND = 'mvPosition.xyz -= viewMatrix[1].xyz * 0.002 * mvPosition.z * mvPosition.z;';
const chunks = THREE.ShaderChunk, project = 'gl_Position = projectionMatrix * mvPosition;';
chunks.project_vertex = chunks.project_vertex.replace(project, `if (projectionMatrix[2][3] != 0.0) ${BEND}\n${project}`);
// A soft light along the edge of every model.
chunks.opaque_fragment = `#if defined(TOON) || defined(STANDARD)
  float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  outgoingLight += vec3(${LOOK.rim.map(v => v.toFixed(3))}) * rim * (0.6 + 0.4 * normal.y);
#endif
` + chunks.opaque_fragment;

const NOISE = `
  float hash(vec2 p) { p = fract(p * vec2(0.1234, 0.4562)); p += dot(p, p.yx + 45.32); return fract((p.x + p.y) * p.x); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < OCTAVES; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }`;
const col = c => ({ value: new THREE.Color(c) });
const time = { value: 0 }, travelled = { value: 0 };
const sunDir = { value: new THREE.Vector3(...LOOK.sunDir).normalize() };
let skyUniforms = null, seaUniforms = null;

function makeSky(scene) {
  const oct = typeof PHONE !== 'undefined' && PHONE ? 2 : 3;
  skyUniforms = {
    time, sunDir, top: col(LOOK.top), mid: col(LOOK.mid), low: col(LOOK.low), sun: col(LOOK.sun), glow: col(LOOK.glow),
    cloud: col(LOOK.cloud), shade: col(LOOK.cloudShade), isle: col(LOOK.isle), cover: { value: LOOK.cover }, sunSize: { value: LOOK.sunSize },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(250, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: skyUniforms,
    vertexShader: 'varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 dir; uniform float time, cover, sunSize; uniform vec3 sunDir, top, mid, low, sun, glow, cloud, shade, isle; ${NOISE.replace('OCTAVES', String(oct))}
      void main() {
        vec3 d = normalize(dir);
        float h = d.y + 0.17; // the curved ground puts the horizon a little below eye level
        vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.26, h)), top, smoothstep(0.16, 0.7, h));
        float s = max(dot(d, sunDir), 0.0), away = acos(min(s, 1.0));
        c += glow * (pow(s, 8.0) * 0.24 + pow(s, 52.0) * 0.42);
        c = mix(c, sun * 1.32, smoothstep(sunSize, sunSize * 0.92, away));
        vec2 q = d.xz / (max(h, 0.0) + 0.16) * vec2(1.1, 1.7) + vec2(time * 0.012, 3.0);
        float n = fbm(q), m = smoothstep(cover, cover + 0.08, n) * smoothstep(0.03, 0.2, h);
        // Reuse the cloud shape + a single cheap noise tap instead of a second fbm loop.
        float lit = smoothstep(cover + 0.02, cover + 0.22, n * 0.65 + noise(q + vec2(0.0, 0.2)) * 0.45);
        c = mix(c, mix(cloud, shade, lit), m * 0.88);
        float az = d.x / max(-d.z, 0.05);
        float hill = 0.085 * exp(-pow((az + 0.95) * 4.0, 2.0)) + 0.05 * exp(-pow((az + 0.68) * 6.0, 2.0)) + 0.07 * exp(-pow((az - 0.35) * 2.2, 2.0)) + 0.012 * noise(vec2(az * 14.0, 1.0));
        c = mix(c, mix(low, isle, smoothstep(-0.01, 0.09, h)), smoothstep(0.004, 0.0, h - 0.015 - hill) * step(d.z, 0.0) * 0.82);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -1;
  scene.add(dome);
}

function makeSea(scene) {
  const geo = new THREE.PlaneGeometry(110, 130, 1, typeof PHONE !== 'undefined' && PHONE ? 56 : 80).rotateX(-Math.PI / 2).translate(-61, 0.02, -53);
  seaUniforms = {
    time, travelled, sunDir, deep: col(LOOK.deep), shallow: col(LOOK.shallow), mirror: col(LOOK.mirror), sun: col(LOOK.sun), wet: col(LOOK.wet), haze: col(LOOK.fog), glitter: { value: LOOK.glitter },
  };
  const sea = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: seaUniforms,
    vertexShader: `varying vec3 w; varying float far; void main() { w = position; vec4 mvPosition = viewMatrix * vec4(position, 1.0); far = -mvPosition.z; ${BEND} ${project} }`,
    fragmentShader: `varying vec3 w; varying float far; uniform float time, travelled, glitter; uniform vec3 sunDir, deep, shallow, mirror, sun, wet, haze; ${NOISE.replace('OCTAVES', '2')}
      void main() {
        vec2 p = vec2(w.x, w.z - travelled);
        float shore = -8.4 + 0.6 * sin(p.y * 0.21) + 0.3 * sin(p.y * 0.53 + 1.0) + 0.45 * sin(time * 0.9 + p.y * 0.05);
        float d = shore - p.x, fogged = smoothstep(34.0, 95.0, far);
        if (d < -1.8) discard;
        if (d < 0.0) { gl_FragColor = vec4(wet, 0.5 * smoothstep(-1.8, -0.1, d)); return; }
        float a = noise(p * vec2(0.9, 0.6) + time * 0.4), b = noise(p * vec2(2.0, 1.3) - time * 0.5);
        vec3 n = normalize(vec3((a - 0.5) * 0.35, 1.0, (b - 0.5) * 0.35)), v = normalize(cameraPosition - w);
        vec3 c = mix(shallow, deep, smoothstep(0.0, 22.0, d + (a - 0.5) * 4.0));
        c = mix(c, mirror, pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.35);
        float s = max(dot(reflect(-v, n), sunDir), 0.0);
        c += sun * (pow(s, 100.0) * glitter + pow(s, 14.0) * 0.16 * glitter);
        // Subtle sunlit ripple sparkles reused from a & b (no extra noise fetch).
        c += 0.14 * smoothstep(0.68, 0.78, a * 0.6 + b * 0.55);
        float roll = fract(d * 0.15 + time * 0.1 + a * 0.42);
        float foam = smoothstep(0.0, 0.05, roll) * smoothstep(0.15, 0.07, roll) * exp(-d * 0.1) * smoothstep(0.2, 0.48, b);
        foam = max(foam, 1.0 - smoothstep(0.2, 0.4 + 0.5 * b, d));
        c = mix(mix(c, vec3(1.0), foam * 0.92), haze, fogged * 0.85);
        gl_FragColor = vec4(c, max(foam, mix(0.62, 1.0, smoothstep(0.0, 4.0, d))));
      }`,
  }));
  sea.frustumCulled = false;
  scene.add(sea);
}

const moodA = new THREE.Color(), moodB = new THREE.Color();
function setMood(progress, scene, hemi, sunLight) {
  if (!skyUniforms) return;
  const p = Math.max(0, Math.min(1, progress));
  const i = p < 0.5 ? 0 : 1, A = MOODS[i], B = MOODS[i + 1];
  const t = Math.max(0, Math.min(1, (p - A.at) / (B.at - A.at)));
  const blend = (u, k) => u.value.copy(moodA.set(A[k])).lerp(moodB.set(B[k]), t);
  for (const k of ['top', 'mid', 'low', 'sun', 'glow', 'cloud', 'shade', 'isle']) blend(skyUniforms[k], k);
  for (const k of ['deep', 'shallow', 'mirror', 'sun']) blend(seaUniforms[k], k);
  blend(seaUniforms.haze, 'fog');
  scene.fog.color.copy(seaUniforms.haze.value);
  hemi.color.copy(moodA.set(A.hemiSky)).lerp(moodB.set(B.hemiSky), t);
  hemi.groundColor.copy(moodA.set(A.hemiGround)).lerp(moodB.set(B.hemiGround), t);
  sunLight.color.copy(moodA.set(A.light)).lerp(moodB.set(B.light), t);
  sunDir.value.set(LOOK.sunDir[0], A.sunY + (B.sunY - A.sunY) * t, LOOK.sunDir[2]).normalize();
}

// Desktop: soft bloom and gentle vignette.
// Phones (especially when screen-sharing to a TV with camera tracking): render directly to canvas to save ~50% GPU time and battery.
function makePainter(renderer, scene, camera) {
  const gl = renderer.getContext();
  const canBloom = renderer.capabilities.isWebGL2 && Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  if ((typeof PHONE !== 'undefined' && PHONE) || !canBloom) {
    return {
      resize() {},
      render(clock, dist) {
        time.value = clock; travelled.value = dist;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      },
    };
  }
  const flat = new THREE.OrthographicCamera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const target = (samples, depthBuffer) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthBuffer });
  const full = target(4, true), a = target(0, false), b = target(0, false);
  const pass = (uniforms, body) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 at; uniform sampler2D map, glow; uniform vec2 dir; uniform float strength; void main() { ${body} }` });
  const bright = pass({ map: { value: null } }, 'vec3 c = min(texture2D(map, at).rgb, vec3(3.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.85, 1.4, l), 1.0);');
  const blur = pass({ map: { value: null }, dir: { value: new THREE.Vector2() } },
    'vec3 c = texture2D(map, at).rgb * 0.227; for (int i = 1; i < 5; i++) { float k = i == 1 ? 0.195 : i == 2 ? 0.122 : i == 3 ? 0.054 : 0.016; c += (texture2D(map, at + dir * float(i)).rgb + texture2D(map, at - dir * float(i)).rgb) * k; } gl_FragColor = vec4(c, 1.0);');
  const mix = pass({ map: { value: null }, glow: { value: null }, strength: { value: LOOK.bloom } }, `
    vec3 c = texture2D(map, at).rgb + texture2D(glow, at).rgb * strength;
    c = mix(c, 0.75 + 0.25 * (1.0 - exp(-(c - 0.75) / 0.25)), step(0.75, c)); // bright colours fade out softly
    c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.12);
    vec2 e = at - 0.5; c *= 1.0 - dot(e, e) * 0.3;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>`);
  const draw = (material, source, to) => {
    material.uniforms.map.value = source.texture; quad.material = material;
    renderer.setRenderTarget(to); renderer.render(quad, flat);
  };
  return {
    resize() {
      const s = renderer.getDrawingBufferSize(new THREE.Vector2());
      const w = Math.max(1, s.x), h = Math.max(1, s.y);
      full.setSize(w, h);
      for (const t of [a, b]) t.setSize(Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(h / 4)));
    },
    render(clock, dist) {
      time.value = clock; travelled.value = dist;
      renderer.setRenderTarget(full); renderer.render(scene, camera);
      draw(bright, full, a);
      for (const spread of [1, 2.5]) {
        blur.uniforms.dir.value.set(spread / a.width, 0); draw(blur, a, b);
        blur.uniforms.dir.value.set(0, spread / a.height); draw(blur, b, a);
      }
      mix.uniforms.glow.value = a.texture;
      draw(mix, full, null);
    },
  };
}
