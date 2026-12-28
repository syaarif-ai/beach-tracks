// Finds the child in the camera picture on a separate thread, so the game does not have to wait for it. Used by camera.js.
let detector;
onmessage = async ({ data }) => {
  try {
    if (data.delegate) {
      const { FilesetResolver, PoseLandmarker } = await import('./lib/mediapipe/vision_bundle.mjs');
      detector = await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('./lib/mediapipe'), data.options);
      postMessage({});
    } else {
      const { landmarks, worldLandmarks } = detector.detectForVideo(data.frame, data.now);
      data.frame.close();
      postMessage({ found: { landmarks, worldLandmarks } });
    }
  } catch (e) { data.frame?.close(); postMessage({ error: String(e?.message || e) }); }
};
