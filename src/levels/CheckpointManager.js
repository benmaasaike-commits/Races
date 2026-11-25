/**
 * CheckpointManager
 * Manages ordered checkpoints around any closed spline, detects missed gates,
 * detects sustained wrong-way driving or stuck state, and provides instant
 * recovery to the last valid checkpoint for both Player and AI racers.
 */

export class CheckpointTracker {
  constructor(config = {}) {
    this.totalLength = Math.max(0.1, config.totalLength || 3.6);
    this.startFinishArc = config.startFinishArc || 0;
    this.checkpointsLapP = Array.isArray(config.checkpointsLapP) && config.checkpointsLapP.length > 0
      ? config.checkpointsLapP.slice().sort((a, b) => a - b)
      : [0.2, 0.4, 0.6, 0.8];

    this.reset();
  }

  reset() {
    this.nextCheckpointIndex = 0; // Must clear 0..checkpointsLapP.length-1 before finish counts
    this.allCheckpointsCleared = false;
    this.lastCheckpointLapP = 0.0;
    this.lastCheckpointArc = this.startFinishArc;
    this.wrongWayTimer = 0.0;
    this.isWrongWay = false;
    this.stuckTimer = 0.0;
    this.isStuck = false;
    this.prevLapP = 0.0;
  }

  getLapProgress(arcS) {
    const rel = ((arcS - this.startFinishArc) % this.totalLength + this.totalLength) % this.totalLength;
    return rel / this.totalLength;
  }

  lapPToArc(lapP) {
    const p = ((lapP % 1.0) + 1.0) % 1.0;
    return (this.startFinishArc + p * this.totalLength) % this.totalLength;
  }

  getTotalProgressMeters(lapCount, arcS, finished = false) {
    if (finished) {
      return 3 * this.totalLength + 10.0;
    }
    const lapP = this.getLapProgress(arcS);
    return (Math.max(1, lapCount) - 1 + lapP) * this.totalLength;
  }

  update(dt, arcS, { speed = 0, throttle = 0, headingDotTangent = 1, airborne = false, countdownLocked = false } = {}) {
    const clampedDt = Math.min(0.1, Math.max(0, dt || 0));
    const lapP = this.getLapProgress(arcS);

    let passedCheckpoint = null;

    if (!this.allCheckpointsCleared && this.nextCheckpointIndex < this.checkpointsLapP.length) {
      const targetLapP = this.checkpointsLapP[this.nextCheckpointIndex];
      // Check crossing or near-gate passage
      const prevDist = targetLapP - this.prevLapP;
      const currDist = lapP - targetLapP;
      const crossedForward =
        (this.prevLapP <= targetLapP && lapP >= targetLapP && (lapP - this.prevLapP) < 0.25) ||
        Math.abs(lapP - targetLapP) < 0.025;

      if (crossedForward && (prevDist >= -0.025 || currDist >= -0.025)) {
        passedCheckpoint = {
          index: this.nextCheckpointIndex,
          total: this.checkpointsLapP.length,
          lapP: targetLapP,
        };
        this.lastCheckpointLapP = targetLapP;
        this.lastCheckpointArc = this.lapPToArc(targetLapP);
        this.nextCheckpointIndex += 1;
        if (this.nextCheckpointIndex >= this.checkpointsLapP.length) {
          this.allCheckpointsCleared = true;
        }
      }
    }

    // Wrong-way detection: either sustained negative speed OR heading reversed relative to spline
    if (!countdownLocked) {
      const movingBackward = speed < -0.035;
      const facingWrongWay = headingDotTangent < -0.25 && Math.abs(speed) > 0.03;
      if (movingBackward || facingWrongWay) {
        this.wrongWayTimer += clampedDt;
      } else {
        this.wrongWayTimer = Math.max(0, this.wrongWayTimer - clampedDt * 2.5);
      }
      this.isWrongWay = this.wrongWayTimer > 0.65;

      // Stuck detection: throttle pressed but virtually no forward speed & not airborne
      if (Math.abs(throttle) > 0.4 && Math.abs(speed) < 0.015 && !airborne) {
        this.stuckTimer += clampedDt;
      } else {
        this.stuckTimer = Math.max(0, this.stuckTimer - clampedDt * 2.0);
      }
      this.isStuck = this.stuckTimer > 2.2;
    } else {
      this.wrongWayTimer = 0;
      this.isWrongWay = false;
      this.stuckTimer = 0;
      this.isStuck = false;
    }

    this.prevLapP = lapP;

    return {
      lapP,
      passedCheckpoint,
      canFinishLap: this.allCheckpointsCleared,
      isWrongWay: this.isWrongWay,
      isStuck: this.isStuck,
      nextCheckpointIndex: this.nextCheckpointIndex,
      totalCheckpoints: this.checkpointsLapP.length,
    };
  }

  onLapCompleted() {
    this.nextCheckpointIndex = 0;
    this.allCheckpointsCleared = false;
    this.lastCheckpointLapP = 0.0;
    this.lastCheckpointArc = this.startFinishArc;
  }

  getRecoveryArc() {
    return this.lastCheckpointArc;
  }
}
