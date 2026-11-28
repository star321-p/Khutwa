// Movement check-in: measures ONLY the overall amount of movement in front of the camera.
// Each frame is shrunk to 64×48 grey pixels, compared with the previous frame, and dropped.
// No recording, no photos, no face or emotion analysis; nothing leaves the device except a
// "movement was higher than usual" event. The baseline is the child's OWN usual level.

const W = 64, H = 48;
const INTERVAL = 500;          // ms between samples
const WARMUP = 40;             // samples (~20 s) to learn the child's usual level
const WINDOW = 40;             // look at the last ~20 s
const SHARE = 0.7;             // 70% of that window must be well above usual
const COOLDOWN = 10 * 60 * 1000;

export class MovementMonitor {
  constructor(opts = {}) {
    this.cooldown = opts.cooldown ?? COOLDOWN;
    this.stream = null; this.video = null; this.timer = null;
    this.prev = null; this.baseline = null; this.samples = []; this.n = 0; this.lastTrigger = 0;
    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
  }

  /** @param {{onTrigger:(info)=>void, onStatus:(s:'on'|'off'|'denied'|'unavailable')=>void}} cb */
  async start(cb) {
    this.cb = cb;
    if (!navigator.mediaDevices?.getUserMedia) { cb.onStatus('unavailable'); return; }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 160 }, height: { ideal: 120 }, frameRate: { ideal: 5 } }, audio: false });
    } catch (e) {
      cb.onStatus(e?.name === 'NotAllowedError' ? 'denied' : 'unavailable');
      return;
    }
    this.video = document.createElement('video');
    this.video.muted = true; this.video.playsInline = true;
    this.video.srcObject = this.stream;
    try { await this.video.play(); } catch (e) { /* some webviews need no play() */ }
    cb.onStatus('on');
    this.timer = setInterval(() => this.sample(), INTERVAL);
  }

  sample() {
    if (!this.video || this.video.readyState < 2) return;
    this.ctx.drawImage(this.video, 0, 0, W, H);
    const px = this.ctx.getImageData(0, 0, W, H).data;
    const grey = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) grey[i] = (px[i * 4] * 3 + px[i * 4 + 1] * 6 + px[i * 4 + 2]) / 10;
    if (this.prev) {
      let sum = 0;
      for (let i = 0; i < grey.length; i++) sum += Math.abs(grey[i] - this.prev[i]);
      this.feed(sum / grey.length);
    }
    this.prev = grey; // the previous tiny grey frame is the only thing kept, and only until the next sample
  }

  /** One movement score (mean pixel change, 0–255). Exposed for testing without a camera. */
  feed(score) {
    this.n++;
    this.samples.push(score);
    if (this.samples.length > WINDOW) this.samples.shift();
    if (this.baseline == null) this.baseline = score;
    const high = Math.max(this.baseline * 2.2, this.baseline + 6);
    // learn the usual level slowly, and not from the high moments themselves
    if (score < high || this.n < WARMUP) this.baseline = this.baseline * 0.97 + score * 0.03;
    const above = this.samples.length ? this.samples.filter((v) => v > high).length / this.samples.length : 0;
    this.cb?.onSample?.({ score, baseline: this.baseline, high, above, need: SHARE, learning: this.n < WARMUP, learnLeft: Math.max(0, Math.ceil(((WARMUP - this.n) * INTERVAL) / 1000)) });
    if (this.n < WARMUP || this.samples.length < WINDOW) return;
    if (above >= SHARE && Date.now() - this.lastTrigger > this.cooldown) {
      this.lastTrigger = Date.now();
      this.samples = [];
      this.cb?.onTrigger({ level: Math.round((score / Math.max(1, this.baseline)) * 10) / 10 });
    }
  }

  stop() {
    clearInterval(this.timer); this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.video = null; this.prev = null;
    this.cb?.onStatus('off');
  }
}
