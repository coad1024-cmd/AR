import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFist(lm) {
  const wrist = lm[0];
  const tips = [8, 12, 16, 20];
  const mcps = [5, 9, 13, 17];
  let curled = 0;
  for (let i = 0; i < 4; i++) {
    if (dist2D(lm[tips[i]], wrist) < dist2D(lm[mcps[i]], wrist) * 1.15) {
      curled++;
    }
  }
  return curled >= 4;
}

function isOpenPalm(lm) {
  const wrist = lm[0];
  const tips = [8, 12, 16, 20];
  const pips = [6, 10, 14, 18];
  let extended = 0;
  for (let i = 0; i < 4; i++) {
    if (dist2D(lm[tips[i]], wrist) > dist2D(lm[pips[i]], wrist) * 1.12) {
      extended++;
    }
  }
  return extended >= 3;
}

export class StarkHandTracker {
  constructor(videoEl, overlayCanvas) {
    this.video = videoEl;
    this.canvas = overlayCanvas;
    this.ctx = overlayCanvas.getContext('2d');
    this.landmarker = null;
    this.delegate = 'GPU';
    this.ready = false;
    this.running = false;
    this.lastVideoTime = -1;

    // Smoothing & hysteresis state
    this.smoothedCursor = null;
    this.smoothedSpread = null;
    this.pinchLocked = false;
  }

  async init() {
    const vision = await FilesetResolver.forVisionTasks('/wasm');
    const baseOpts = {
      modelAssetPath: '/models/hand_landmarker.task',
      delegate: 'GPU',
    };
    const commonOpts = {
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
    };

    try {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: baseOpts,
        ...commonOpts,
      });
      this.delegate = 'GPU';
    } catch {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { ...baseOpts, delegate: 'CPU' },
        ...commonOpts,
      });
      this.delegate = 'CPU';
    }
    this.ready = true;
  }

  async startCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: false,
    });
    this.video.srcObject = stream;
    await this.video.play();
    this.running = true;
    this.smoothedCursor = null;
    this.smoothedSpread = null;
    this.pinchLocked = false;
  }

  stopCamera() {
    this.running = false;
    this.smoothedCursor = null;
    this.smoothedSpread = null;
    this.pinchLocked = false;
    if (this.video.srcObject) {
      for (const track of this.video.srcObject.getTracks()) {
        track.stop();
      }
      this.video.srcObject = null;
    }
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Projects raw video normalized coordinates (vx, vy) onto the mirrored
   * object-fit: cover viewport canvas so hand joints align pixel-for-pixel.
   */
  #projectCoverMirrored(vx, vy) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const vw = this.video.videoWidth || cw;
    const vh = this.video.videoHeight || ch;

    const viewAR = cw / Math.max(1, ch);
    const videoAR = vw / Math.max(1, vh);

    let rw = cw;
    let rh = ch;
    let offsetX = 0;
    let offsetY = 0;

    if (viewAR > videoAR) {
      rw = cw;
      rh = cw / videoAR;
      offsetY = (ch - rh) * 0.5;
    } else {
      rh = ch;
      rw = ch * videoAR;
      offsetX = (cw - rw) * 0.5;
    }

    const px = offsetX + (1 - vx) * rw;
    const py = offsetY + vy * rh;
    return {
      px,
      py,
      nx: px / Math.max(1, cw),
      ny: py / Math.max(1, ch),
    };
  }

  detect(nowMs) {
    if (!this.ready || !this.running || this.video.readyState < 2) {
      return null;
    }

    if (this.canvas.width !== window.innerWidth || this.canvas.height !== window.innerHeight) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }

    if (this.video.currentTime === this.lastVideoTime) {
      return null;
    }
    this.lastVideoTime = this.video.currentTime;

    const result = this.landmarker.detectForVideo(this.video, nowMs);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const landmarksList = result?.landmarks || [];
    if (landmarksList.length === 0) {
      this.smoothedCursor = null;
      this.smoothedSpread = null;
      this.pinchLocked = false;
      return {
        handsCount: 0,
        mode: 'IDLE',
        primaryCursor: null,
        isPinching: false,
        isFist: false,
        isOpenPalm: false,
        twoHandSpread: null,
        gestureLabel: 'NO HAND DETECTED',
      };
    }

    for (const lm of landmarksList) {
      this.#drawHandSkeleton(lm);
    }

    const primary = landmarksList[0];
    const thumbTip = primary[4];
    const indexTip = primary[8];
    const pinchDist = dist2D(thumbTip, indexTip);

    // Hysteresis prevents accidental pinch drop during mid-air part dragging
    if (this.pinchLocked) {
      if (pinchDist > 0.072) this.pinchLocked = false;
    } else if (pinchDist < 0.054) {
      this.pinchLocked = true;
    }
    const pinching = this.pinchLocked;
    const fist = !pinching && isFist(primary);
    const palm = !pinching && !fist && isOpenPalm(primary);

    // Project pinch midpoint to exact mirrored cover screen coordinates + EMA smooth
    const rawProjected = this.#projectCoverMirrored(
      (thumbTip.x + indexTip.x) * 0.5,
      (thumbTip.y + indexTip.y) * 0.5
    );
    if (!this.smoothedCursor) {
      this.smoothedCursor = { x: rawProjected.nx, y: rawProjected.ny };
    } else {
      const alpha = 0.48;
      this.smoothedCursor.x += (rawProjected.nx - this.smoothedCursor.x) * alpha;
      this.smoothedCursor.y += (rawProjected.ny - this.smoothedCursor.y) * alpha;
    }

    let twoHandSpread = null;
    if (landmarksList.length >= 2) {
      const rawSpread = dist2D(landmarksList[0][9], landmarksList[1][9]);
      this.smoothedSpread =
        this.smoothedSpread === null
          ? rawSpread
          : this.smoothedSpread + (rawSpread - this.smoothedSpread) * 0.4;
      twoHandSpread = this.smoothedSpread;
    } else {
      this.smoothedSpread = null;
    }

    // Mutually exclusive gesture mode priority
    let mode = 'IDLE';
    let gestureLabel = 'TRACKING HAND';
    if (twoHandSpread !== null) {
      mode = 'TWO_HAND_EXPLODE';
      gestureLabel = `TWO-HAND EXPLODE (${Math.round(Math.min(1, Math.max(0, (twoHandSpread - 0.16) / 0.44)) * 100)}%)`;
    } else if (fist) {
      mode = 'FIST_REASSEMBLE';
      gestureLabel = 'FIST // REASSEMBLE';
    } else if (pinching) {
      mode = 'PINCH_GRAB';
      gestureLabel = 'PINCH // GRAB & EXTRACT';
    } else if (palm) {
      mode = 'OPEN_PALM_ORBIT';
      gestureLabel = 'OPEN PALM // ROTATE MODEL';
    }

    this.#drawReticle(
      this.smoothedCursor.x * this.canvas.width,
      this.smoothedCursor.y * this.canvas.height,
      mode === 'PINCH_GRAB'
    );

    return {
      handsCount: landmarksList.length,
      mode,
      primaryCursor: { ...this.smoothedCursor },
      isPinching: mode === 'PINCH_GRAB',
      isFist: mode === 'FIST_REASSEMBLE',
      isOpenPalm: mode === 'OPEN_PALM_ORBIT',
      twoHandSpread,
      gestureLabel,
    };
  }

  #drawHandSkeleton(lm) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 8;

    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = this.#projectCoverMirrored(lm[a].x, lm[a].y);
      const pb = this.#projectCoverMirrored(lm[b].x, lm[b].y);
      ctx.beginPath();
      ctx.moveTo(pa.px, pa.py);
      ctx.lineTo(pb.px, pb.py);
      ctx.stroke();
    }

    for (let i = 0; i < lm.length; i++) {
      const p = this.#projectCoverMirrored(lm[i].x, lm[i].y);
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.fillStyle = isTip ? '#f59e0b' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.px, p.py, isTip ? 4.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #drawReticle(x, y, active) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = active ? '#f59e0b' : '#38bdf8';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.shadowColor = active ? '#f59e0b' : '#38bdf8';
    ctx.shadowBlur = 12;

    const r = active ? 16 : 22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - r - 6, y);
    ctx.lineTo(x - r + 4, y);
    ctx.moveTo(x + r - 4, y);
    ctx.lineTo(x + r + 6, y);
    ctx.moveTo(x, y - r - 6);
    ctx.lineTo(x, y - r + 4);
    ctx.moveTo(x, y + r - 4);
    ctx.lineTo(x, y + r + 6);
    ctx.stroke();
    ctx.restore();
  }
}
