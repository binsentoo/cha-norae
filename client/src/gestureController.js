// gestureController.js: camera + MediaPipe hand gestures
// open_palm --> closed_fist calls onSkip
// thumb_up: like song
import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";

const MEDIAPIPE_VERSION = "1.2.3";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL = "/gesture_recognizer.task";

const SAMPLE_INTERVAL_MS = 100; // about 10 checks per second; inference blocks the main thread
const MIN_SCORE = 0.65;
const STATE_COOLDOWN_MS = 500;
const SKIP_COOLDOWN_MS = 2000;
const LIKE_COOLDOWN_MS = 1000;

const hasFrameCallback = "requestVideoFrameCallback" in HTMLVideoElement.prototype;

let recognizer = null;
let stream = null;
let videoEl = null;
let onSkipCallback = null;
let onLikeCallback = null;
let running = false;
let frameHandle = null;
let timerHandle = null;
let lastRun = 0;

let lastState = null;
let lastStateTime = 0;
let lastSkipTime = 0;
let lastLikeTime = 0;

async function createRecognizer() {
    const vision = await FilesetResolver.forVisionTasks(WASM_URL);
    const options = (delegate) => ({
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: "VIDEO",
        numHands: 1,
    });

    try {
        return await GestureRecognizer.createFromOptions(vision, options("GPU"));
    } catch (e) {
        console.warn("GPU delegate failed, falling back to CPU", e);
        return await GestureRecognizer.createFromOptions(vision, options("CPU"));
    }
}

function detect(timestamp) {
    if (!running || !videoEl || videoEl.readyState < 2) return;

    try {
        const result = recognizer.recognizeForVideo(videoEl, timestamp);
        if (!result.gestures || result.gestures.length === 0) return;

        const top = result.gestures[0][0];
        const name = top.categoryName;
        if (top.score < MIN_SCORE || (name !== "Open_Palm" && name !== "Closed_Fist" && name !== "Thumb_Up")) return;

        const now = performance.now();
        if (name === lastState || now - lastStateTime <= STATE_COOLDOWN_MS) return;

        if (lastState === "Open_Palm" && name === "Closed_Fist") {
            if (now - lastSkipTime > SKIP_COOLDOWN_MS) {
                lastSkipTime = now;
                onSkipCallback();
            }
        }

        if (name === "Thumb_Up") {
            if (now - lastLikeTime > LIKE_COOLDOWN_MS) {
                lastLikeTime = now;
                onLikeCallback();
            }
        }

        lastState = name;
        lastStateTime = now;
    } catch (e) {
        console.error("Gesture detection error:", e);
    }
}

function onFrame(now) {
    if (!running) return;
    if (now - lastRun >= SAMPLE_INTERVAL_MS) {
        lastRun = now;
        detect(now);
    }
    frameHandle = videoEl.requestVideoFrameCallback(onFrame);
}

export async function startGestureControl(video, onSkip, likeSong) {
    if (running) return;
    running = true;
    videoEl = video;
    onSkipCallback = onSkip;
    onLikeCallback = likeSong;
    lastState = null;
    lastStateTime = 0;
    lastRun = 0;

    let newStream = null;
    try {
        if (!recognizer) recognizer = await createRecognizer();
        newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        });
    } catch (e) {
        running = false;
        throw e;
    }

    // stopGestureControl() was called while the model or camera was still loading
    if (!running) {
        newStream.getTracks().forEach((t) => t.stop());
        return;
    }

    stream = newStream;
    videoEl.srcObject = stream;

    try {
        await videoEl.play();
    } catch (e) {
        stopGestureControl();
        throw e;
    }

    if (hasFrameCallback) {
        frameHandle = videoEl.requestVideoFrameCallback(onFrame);
    } else {
        timerHandle = setInterval(() => detect(performance.now()), SAMPLE_INTERVAL_MS);
    }
}

export function stopGestureControl() {
    running = false;

    if (frameHandle !== null && videoEl && hasFrameCallback) {
        videoEl.cancelVideoFrameCallback(frameHandle);
    }
    frameHandle = null;

    if (timerHandle !== null) {
        clearInterval(timerHandle);
        timerHandle = null;
    }

    if (stream) {
        stream.getTracks().forEach((t) => t.stop()); // releases the camera
        stream = null;
    }

    if (videoEl) {
        videoEl.pause();
        videoEl.srcObject = null;
    }

    lastState = null;
}