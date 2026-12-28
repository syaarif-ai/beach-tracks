// Camera controls. Frames are read on this computer and thrown away: nothing is saved or sent.

// Tune detection here. Heights are fractions of the child's torso (shoulder to hip).
const JUMP_UP = 0.18;    // shoulders and hips rise this much
const DUCK_DOWN = 0.35;  // shoulders drop this much
const SIDE = 1 / 6;      // half the width of the centre lane: the picture is split in three equal parts, and the lines never move
const RESTART = 3000;    // hold one hand up this long (milliseconds) to start again

const clear = p => p && (p.visibility ?? 1) > 0.5;

// Which arms are in the air: 0, 1 or 2. The hands may be above the picture, then the elbows decide.
export function handsUp(points, aspect = 4 / 3) {
  if (!clear(points?.[11]) || !clear(points[12])) return 0;
  const torso = Math.max(0.05, Math.abs(points[11].x - points[12].x) * aspect * 1.4);
  return [[11, 13, 15], [12, 14, 16]].filter(([s, e, w]) =>
    (clear(points[w]) && points[s].y - points[w].y > torso * 0.35) || (clear(points[e]) && points[s].y - points[e].y > torso * 0.15)).length;
}

// Turns body points into game actions. aspect = picture width / height.
export function createTracker() {
  let base = null, samples = [], lane = 0, pose = 'stand', since = 0, sized = 0, seen = 0, shape = 0;
  const learn = () => { base = null; samples = []; pose = 'stand'; };
  return function (points, now, aspect = 4 / 3) {
    const [ls, rs, lh, rh] = [11, 12, 23, 24].map(i => points?.[i]);
    if (aspect !== shape) { shape = aspect; learn(); } // the phone was turned
    if (!clear(ls) || !clear(rs)) { if (now - seen > 1500) learn(); return null; }
    seen = now;
    const x = 1 - (ls.x + rs.x) / 2; // mirrored, like looking in a mirror
    const sy = (ls.y + rs.y) / 2, wide = Math.abs(ls.x - rs.x) * aspect;
    const hy = clear(lh) && clear(rh) ? (lh.y + rh.y) / 2 : null; // the hips help, but may be out of view

    // The lane depends only on where the child is in the picture. Going back needs a little more, to avoid flicker at a line.
    const edge = l => l === lane ? SIDE * 0.8 : SIDE;
    lane = x - 0.5 < -edge(-1) ? -1 : x - 0.5 > edge(1) ? 1 : 0;

    if (!base) { // learn where the child stands, once the child stands still
      samples.push({ x, sy, hy, wide, now });
      while (samples.length > 5 && now - samples[0].now > 800) samples.shift();
      const all = k => samples.map(s => s[k]), avg = k => all(k).reduce((a, v) => a + v, 0) / samples.length;
      const spread = k => Math.max(...all(k)) - Math.min(...all(k));
      if (samples.length < 5 || now - samples[0].now < 600 || spread('x') > 0.05 || spread('sy') > 0.05 || spread('wide') > 0.15 * avg('wide')) return { ready: false, lane, x };
      const hips = all('hy').every(v => v !== null);
      base = { sy: avg('sy'), hy: hips ? avg('hy') : null, wide: avg('wide') };
      base.torso = Math.max(0.05, hips ? base.hy - base.sy : base.wide * 1.4); // without hips: guess from the shoulders
      sized = now;
    }
    // Much bigger or smaller for a while: the child walked closer or further, so learn again.
    if (Math.abs(Math.log(wide / base.wide)) < 0.3) sized = now;
    else if (now - sized > 700) { learn(); return { ready: false, lane, x }; }

    const up = (base.sy - sy) / base.torso, hipUp = base.hy !== null && hy !== null ? (base.hy - hy) / base.torso : up;
    const next = up > JUMP_UP && hipUp > JUMP_UP ? 'jump' : -up > DUCK_DOWN ? 'duck' : 'stand';
    const changed = next !== pose;
    if (changed) { pose = next; since = now; }

    if (pose === 'stand' && Math.abs(up) < 0.1) { // follow slow drifting
      base.sy += (sy - base.sy) * 0.03;
      if (base.hy !== null && hy !== null) base.hy += (hy - base.hy) * 0.03;
    } else if (pose !== 'stand' && now - since > (pose === 'jump' ? 1500 : 4000)) { // nobody jumps that long: learn again
      learn();
      return { ready: false, lane, x };
    }

    return { ready: true, lane, pose, changed, x };
  };
}

// Which way the upper and lower arms point, as [to the child's left, up, forward]. An arm that is out of view is null.
export function readArms(world, before) {
  const arm = (joints, old) => {
    const p = joints.map(i => world?.[i]);
    if (!p.every(q => q && (q.visibility ?? 1) > 0.5)) return null;
    return [0, 1].map(k => {
      const a = p[k], b = p[k + 1];
      const d = [b.x - a.x, a.y - b.y, (a.z - b.z) * 0.6]; // depth is a guess of the detector, so it counts less
      const size = Math.hypot(...d) || 1;
      return d.map((v, i) => old ? old[k][i] + (v / size - old[k][i]) * 0.5 : v / size); // smooth out shaking
    });
  };
  return { left: arm([11, 13, 15], before?.left), right: arm([12, 14, 16], before?.right) };
}

if (typeof document !== 'undefined') setup();

const options = delegate => ({ baseOptions: { modelAssetPath: './lib/mediapipe/pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1 });
// The detector on its own thread, so the game keeps running smoothly.
async function besideGame(delegate) {
  const worker = new Worker('./pose-worker.js');
  const ask = (message, move) => new Promise((ok, no) => {
    worker.onmessage = ({ data }) => data.error ? no(new Error(data.error)) : ok(data.found);
    worker.onerror = e => no(new Error(e.message || 'The worker did not start'));
    worker.postMessage(message, move);
  });
  try { await ask({ delegate, options: options(delegate) }); } catch (e) { worker.terminate(); throw e; }
  return {
    gap: 40, // milliseconds between two looks
    async detect(video, now) { const frame = await createImageBitmap(video); return ask({ frame, now }, [frame]); },
    close() { worker.terminate(); },
  };
}
// Some browsers cannot do that: then it runs between the frames of the game, less often.
async function insideGame(delegate) {
  const { FilesetResolver, PoseLandmarker } = await import('./lib/mediapipe/vision_bundle.mjs');
  const detector = await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('./lib/mediapipe'), options(delegate));
  return { gap: 80, detect: async (video, now) => detector.detectForVideo(video, now), close() { detector.close(); } };
}
const make = delegate => besideGame(delegate).catch(e => { console.warn(e); return insideGame(delegate); });

function setup() {
  const button = document.getElementById('camera'), video = document.getElementById('preview');
  const status = document.getElementById('camstatus');
  button.onclick = async () => {
    button.disabled = true;
    status.textContent = 'Starting the camera…';
    let detector = null, stream = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera unavailable');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
      detector = await make('GPU').catch(() => make('CPU'));
      video.srcObject = stream;
      await video.play();
      document.getElementById('view').hidden = false;
      document.body.classList.add('cam');
      button.hidden = true;
      document.getElementById('cam').prepend(status); // from now on it is also visible during the run
      resize(); // makes room for the picture
      watch(detector, () => make('CPU'), video, status, stream);
    } catch (e) {
      detector?.close();
      stream?.getTracks().forEach(t => t.stop());
      video.srcObject = null;
      console.error(e);
      button.disabled = false;
      status.textContent = 'The camera did not start. Allow the camera, then try again.';
    }
  };
}

function watch(detector, slower, video, status, stream) {
  const track = createTracker(), began = performance.now();
  let lastTime = -1, busy = false, looked = -1e9, cameraLane = 0, found = null, everSeen = false, said = 0, disconnected = false;
  let lastUp = -1e9, upSince = 0, wasUp = false, oneUp = 0, lastOne = -1e9, armed = false, lastMode = '', modeSince = 0;
  const zones = [0, 1, 2].map(i => document.getElementById('zone' + i)), spot = document.getElementById('spot');
  const say = text => { if (status.textContent !== text) status.textContent = text; };
  stream?.getVideoTracks?.()[0]?.addEventListener('ended', () => { disconnected = true; say('Camera disconnected.'); });
  (function loop() {
    requestAnimationFrame(loop);
    const now = performance.now();
    if (disconnected || !detector || busy || video.readyState < 2 || !video.videoWidth || !video.videoHeight || video.currentTime === lastTime || now - looked < detector.gap) return;
    lastTime = video.currentTime; looked = now; busy = true;
    detector.detect(video, now).catch(e => { console.warn(e); return null; }).then(seen => { busy = false; found = seen; react(now); });
  })();
  function react(now) {
    everSeen ||= !!found?.landmarks?.[0];
    if (!everSeen && slower && now - began > 8000) { // some phones find nobody with their graphics chip: use the processor
      const again = slower, old = detector; slower = detector = null;
      say('No one found yet. Trying again…');
      again().then(d => { detector = d; old.close(); }, e => { detector = old; console.warn(e); });
      return;
    }
    const points = found?.landmarks?.[0], aspect = video.videoHeight ? video.videoWidth / video.videoHeight : 4 / 3;
    const result = track(points, now, aspect);
    spot.hidden = !result;
    if (result) spot.style.left = result.x * 100 + '%';
    zones.forEach((z, i) => z.classList.toggle('on', i - 1 === result?.lane));

    // Both hands up: starts the run in the menu, jumps during the run. The hands must come down in between.
    if (mode !== lastMode) { lastMode = mode; modeSince = now; armed = false; cameraLane = 0; } // a new run begins in the centre
    const arms = handsUp(points, aspect);
    if (arms === 2) lastUp = now;
    const up = now - lastUp < 250, raised = up && !wasUp, menuOpen = (mode === 'menu' || mode === 'done') && naming === null;
    if (raised) upSince = now;
    if (!up) armed = true;
    wasUp = up;
    if (mode === 'menu' && result?.ready && result.lane) who = result.lane < 0 ? 0 : 1; // step left or right to choose
    picks.forEach((b, i) => b.classList.toggle('on', i === who));
    if (menuOpen && armed && up && now - upSince > 500 && now - modeSince > (mode === 'done' ? 3000 : 0)) start(who);
    else if (mode === 'run' && raised) jump();
    // One hand up and held: start the run again. The hand must come down before it counts once more.
    if (arms === 1 && !up) lastOne = now;
    if (now - lastOne >= 250) oneUp = now;
    const held = mode === 'run' ? now - oneUp : 0;
    if (held > RESTART) { start(who); oneUp = Infinity; cameraLane = 0; }
    hands = readArms(found?.worldLandmarks?.[0], hands);
    const act = held > 500 ? 'Hold to restart… ' + Math.ceil((RESTART - held) / 1000) : mode === 'run' && up ? 'Jump!' : result?.ready && (result.pose === 'jump' ? 'Jump!' : result.pose === 'duck' ? 'Duck!' : result.lane < 0 ? '← Left' : result.lane > 0 ? 'Right →' : '');
    if (act) said = now;
    if (act || now - said > 500) say(act || (!result ? 'Step back to show your shoulders' : !result.ready ? 'Stand still for a moment…' : mode === 'run' ? 'Camera ready' : mode === 'done' ? 'Lift both hands to play again!' : 'Lift both hands to start!'));

    // The game's own variables and functions are shared with this file.
    if (!result || mode !== 'run') { duckHeld = false; return; }
    if (result.lane !== cameraLane) lane = cameraLane = result.lane;
    if (!result.ready) { duckHeld = false; return; }
    if (result.changed && result.pose === 'jump') jump();
    if (result.changed && result.pose === 'duck') duck();
    duckHeld = result.pose === 'duck';
  }
}
