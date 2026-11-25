import * as THREE from 'three';

/**
 * GhostManager
 * Records the player's best lap trajectory scoped per levelId and provides
 * smooth zero-GC interpolation for ghost car playback and live lap deltas.
 */
export class GhostManager {
  constructor(options = {}) {
    this.levelId = options.levelId || 'desk';
    this.storageKey = options.storageKey || `desk_racer_ghost_${this.levelId}_v2`;
    this.sampleInterval = options.sampleInterval || 0.03; // ~33 Hz

    this.isRecording = false;
    this.currentLapSamples = [];
    this.lastSampleTime = -1;

    this.bestLapTime = null;
    this.bestLapSamples = null;

    this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;

    this._pos0 = new THREE.Vector3();
    this._pos1 = new THREE.Vector3();
    this._quat0 = new THREE.Quaternion();
    this._quat1 = new THREE.Quaternion();

    this._outPose = {
      active: false,
      visible: false,
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      speed: 0,
      steerAngle: 0,
      driftAngle: 0,
      boost: false,
      s: 0,
      lapTime: 0,
      bestLapTime: 0,
      deltaSeconds: 0,
      isAhead: false,
      finished: false,
    };

    this.loadPersistedGhost();
  }

  setLevel(levelId) {
    const nextId = levelId || 'desk';
    this.levelId = nextId;
    this.storageKey = `desk_racer_ghost_${nextId}_v2`;
    this.isRecording = false;
    this.currentLapSamples = [];
    this.lastSampleTime = -1;
    this.bestLapTime = null;
    this.bestLapSamples = null;
    this.loadPersistedGhost();
  }

  loadPersistedGhost() {
    try {
      let saved = localStorage.getItem(this.storageKey);
      // Fallback migration for legacy desk ghost key
      if (!saved && this.levelId === 'desk') {
        saved = localStorage.getItem('desk_racer_ghost_best_lap_v1');
      }
      if (saved) {
        const data = JSON.parse(saved);
        if (
          data &&
          typeof data.bestLapTime === 'number' &&
          Array.isArray(data.samples) &&
          data.samples.length >= 2
        ) {
          this.bestLapTime = data.bestLapTime;
          this.bestLapSamples = data.samples;
        }
      }
    } catch (_err) {
      // Ignore storage failures
    }
  }

  savePersistedGhost() {
    try {
      if (this.bestLapTime !== null && this.bestLapSamples && this.bestLapSamples.length >= 2) {
        const payload = JSON.stringify({
          levelId: this.levelId,
          bestLapTime: this.bestLapTime,
          samples: this.bestLapSamples,
        });
        localStorage.setItem(this.storageKey, payload);
      }
    } catch (_err) {
      // Ignore storage quota warnings
    }
  }

  clearGhost() {
    this.bestLapTime = null;
    this.bestLapSamples = null;
    this.currentLapSamples = [];
    try {
      localStorage.removeItem(this.storageKey);
    } catch (_err) {
      // Ignore
    }
  }

  hasBestLap() {
    return Boolean(this.bestLapTime !== null && this.bestLapSamples && this.bestLapSamples.length >= 2);
  }

  startRecording() {
    this.isRecording = true;
    this.currentLapSamples = [];
    this.lastSampleTime = -1;
  }

  stopRecording() {
    this.isRecording = false;
    this.currentLapSamples = [];
  }

  recordSample(lapTime, state) {
    if (!this.isRecording || lapTime < 0 || !state) return;

    if (this.lastSampleTime >= 0 && lapTime - this.lastSampleTime < this.sampleInterval) {
      return;
    }
    this.lastSampleTime = lapTime;

    this.currentLapSamples.push({
      t: Number(lapTime.toFixed(3)),
      x: Number(state.position.x.toFixed(5)),
      y: Number(state.position.y.toFixed(5)),
      z: Number(state.position.z.toFixed(5)),
      qx: Number(state.quaternion.x.toFixed(4)),
      qy: Number(state.quaternion.y.toFixed(4)),
      qz: Number(state.quaternion.z.toFixed(4)),
      qw: Number(state.quaternion.w.toFixed(4)),
      speed: Number(state.speed.toFixed(4)),
      steerAngle: Number((state.steerAngle || 0).toFixed(3)),
      driftAngle: Number((state.driftAngle || 0).toFixed(3)),
      boost: Boolean(state.boostActive > 0),
      s: Number((state.s || 0).toFixed(4)),
    });
  }

  onLapComplete(lapTime) {
    let wasNewBest = false;
    if (this.isRecording && this.currentLapSamples.length >= 10 && lapTime > 3.0) {
      if (this.bestLapTime === null || lapTime < this.bestLapTime) {
        this.bestLapTime = lapTime;
        this.bestLapSamples = this.currentLapSamples.slice();
        this.savePersistedGhost();
        wasNewBest = true;
      }
    }
    this.currentLapSamples = [];
    this.lastSampleTime = -1;
    return wasNewBest;
  }

  getGhostPose(currentLapTime, playerState = null) {
    const out = this._outPose;
    out.active = false;
    out.visible = false;

    if (!this.enabled || !this.hasBestLap()) {
      return out;
    }

    const samples = this.bestLapSamples;
    const n = samples.length;
    out.active = true;
    out.bestLapTime = this.bestLapTime;
    out.lapTime = currentLapTime;

    if (currentLapTime >= this.bestLapTime) {
      const last = samples[n - 1];
      out.position.set(last.x, last.y, last.z);
      out.quaternion.set(last.qx, last.qy, last.qz, last.qw);
      out.speed = 0;
      out.steerAngle = 0;
      out.driftAngle = 0;
      out.boost = false;
      out.s = last.s;
      out.finished = true;
      out.visible = true;

      if (playerState) {
        out.deltaSeconds = currentLapTime - this.bestLapTime;
        out.isAhead = false;
      }
      return out;
    }

    out.finished = false;
    out.visible = true;

    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].t <= currentLapTime) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }

    const i0 = lo;
    const i1 = Math.min(n - 1, lo + 1);
    const s0 = samples[i0];
    const s1 = samples[i1];

    let alpha = 0.0;
    const dt = s1.t - s0.t;
    if (dt > 1e-4) {
      alpha = THREE.MathUtils.clamp((currentLapTime - s0.t) / dt, 0.0, 1.0);
    }

    this._pos0.set(s0.x, s0.y, s0.z);
    this._pos1.set(s1.x, s1.y, s1.z);
    out.position.lerpVectors(this._pos0, this._pos1, alpha);

    this._quat0.set(s0.qx, s0.qy, s0.qz, s0.qw);
    this._quat1.set(s1.qx, s1.qy, s1.qz, s1.qw);
    out.quaternion.copy(this._quat0).slerp(this._quat1, alpha);

    out.speed = THREE.MathUtils.lerp(s0.speed, s1.speed, alpha);
    out.steerAngle = THREE.MathUtils.lerp(s0.steerAngle, s1.steerAngle, alpha);
    out.driftAngle = THREE.MathUtils.lerp(s0.driftAngle, s1.driftAngle, alpha);
    out.boost = s0.boost || s1.boost;
    out.s = THREE.MathUtils.lerp(s0.s, s1.s, alpha);

    if (playerState) {
      const playerS = playerState.s || 0;
      let ghostTimeAtPlayerS = -1;
      let minArcDiff = Infinity;

      for (let k = 0; k < n; k++) {
        const diff = Math.abs(samples[k].s - playerS);
        if (diff < minArcDiff) {
          minArcDiff = diff;
          ghostTimeAtPlayerS = samples[k].t;
        }
      }

      if (ghostTimeAtPlayerS >= 0) {
        out.deltaSeconds = currentLapTime - ghostTimeAtPlayerS;
        out.isAhead = out.deltaSeconds <= 0;
      } else {
        out.deltaSeconds = 0;
        out.isAhead = true;
      }
    }

    return out;
  }
}
