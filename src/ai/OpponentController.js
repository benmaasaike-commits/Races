import * as THREE from 'three';
import { getSurfacePhysics } from '../physics/SurfacePhysics.js';
import { buildVehicleProfile } from '../physics/VehicleProfiles.js';
import { CheckpointTracker } from '../levels/CheckpointManager.js';

const SKILL_CONFIG = {
  easy: { cornerBrake: 0.72, shortcutChance: 0.08, mistakeRate: 0.14, boostUse: 0.35, rubberBand: 0.02 },
  normal: { cornerBrake: 0.80, shortcutChance: 0.22, mistakeRate: 0.09, boostUse: 0.58, rubberBand: 0.04 },
  hard: { cornerBrake: 0.87, shortcutChance: 0.42, mistakeRate: 0.05, boostUse: 0.78, rubberBand: 0.06 },
  expert: { cornerBrake: 0.93, shortcutChance: 0.65, mistakeRate: 0.025, boostUse: 0.94, rubberBand: 0.08 },
};

export class OpponentController {
  constructor(def, index, physicsCtrl, levelDef) {
    this.id = def.id;
    this.name = def.name;
    this.index = index;
    this.colorHex = def.colorHex || 0x38bdf8;
    this.skill = def.skill || 'normal';
    this.basePace = def.basePace || 0.95;
    this.vehicleProfile = buildVehicleProfile(def.vehicleId || 'beach_buggy', {
      paint: 'ocean_cyan',
    });
    this.skillCfg = SKILL_CONFIG[this.skill] || SKILL_CONFIG.normal;
    this.physicsCtrl = physicsCtrl;
    this.levelDef = levelDef;
    this.totalLength = physicsCtrl.totalLength;
    this.startFinishArc = physicsCtrl.startFinishArc;
    this.maxLaps = levelDef?.laps || 3;

    this.checkpointTracker = new CheckpointTracker({
      totalLength: this.totalLength,
      startFinishArc: this.startFinishArc,
      checkpointsLapP: levelDef?.checkpointsLapP || [0.18, 0.36, 0.56, 0.76, 0.92],
    });

    // Grid slot offsets around startFinishArc (all safely behind finish line)
    const gridOffsets = [
      { ds: -0.006, lat: -0.0044 },
      { ds: -0.011, lat: 0.0044 },
      { ds: -0.018, lat: -0.0044 },
      { ds: -0.032, lat: 0.0044 },
      { ds: -0.040, lat: -0.0044 },
    ];
    this.gridSlot = gridOffsets[index % gridOffsets.length];

    this.preferredLane = (index % 2 === 0 ? -1 : 1) * (0.0022 + (index % 3) * 0.0012);
    this.laneTimer = 1.5 + index * 0.7;

    this.state = {
      s: 0,
      lateralOffset: 0,
      speed: 0,
      headingYaw: 0,
      steerAngle: 0,
      hopHeight: 0,
      hopVel: 0,
      airborne: false,
      boostActive: 0,
      boostCharge: 0.5,
      stumbleTimer: 0,
      activeShortcut: null,
      lapCount: 1,
      lapTimes: [],
      currentLapTime: 0,
      totalRaceTime: 0,
      raceFinished: false,
      finishTotalTime: null,
      totalProgressMeters: 0,
      nearMissCooldown: 0,
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
    };

    this._left = new THREE.Vector3();
    this._rotMat = new THREE.Matrix4();
    this._baseQuat = new THREE.Quaternion();
    this._yawQuat = new THREE.Quaternion();
    this._sampleOut = {
      index: 0,
      sector: 6,
      position: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      bankDeg: 0,
      signedCurvature: 0,
      slope: 0,
      surface: 'plastic',
      jumpZone: 0,
      jumpLaunch: 0,
      boostPad: 0,
      lapProgress: 0,
    };

    this.resetToGrid();
  }

  resetToGrid() {
    const startArc = ((this.startFinishArc + this.gridSlot.ds) % this.totalLength + this.totalLength) % this.totalLength;
    this.state.s = startArc;
    this.state.lateralOffset = this.gridSlot.lat;
    this.state.speed = 0;
    this.state.headingYaw = 0;
    this.state.steerAngle = 0;
    this.state.hopHeight = 0;
    this.state.hopVel = 0;
    this.state.airborne = false;
    this.state.boostActive = 0;
    this.state.boostCharge = 0.5;
    this.state.stumbleTimer = 0;
    this.state.activeShortcut = null;
    this.state.lapCount = 1;
    this.state.lapTimes = [];
    this.state.currentLapTime = 0;
    this.state.totalRaceTime = 0;
    this.state.raceFinished = false;
    this.state.finishTotalTime = null;
    this.state.nearMissCooldown = 0;
    this.checkpointTracker.reset();
    this._syncPose();
  }

  _syncPose() {
    const frame = this.physicsCtrl.sampleTrackAtArcLength(this.state.s, this._sampleOut);
    this.state.position
      .copy(frame.position)
      .addScaledVector(frame.right, this.state.lateralOffset)
      .addScaledVector(frame.normal, 0.0003 + this.state.hopHeight);

    this._left.crossVectors(frame.normal, frame.tangent).normalize();
    this._rotMat.makeBasis(this._left, frame.normal, frame.tangent);
    this._baseQuat.setFromRotationMatrix(this._rotMat);
    this._yawQuat.setFromAxisAngle(frame.normal, this.state.headingYaw);
    this.state.quaternion.copy(this._yawQuat.multiply(this._baseQuat));

    this.state.totalProgressMeters = this.checkpointTracker.getTotalProgressMeters(
      this.state.lapCount,
      this.state.s,
      this.state.raceFinished
    );
  }

  step(dt, playerState, lap3Escalated = false) {
    const clampedDt = Math.min(dt, 0.05);
    if (this.state.nearMissCooldown > 0) {
      this.state.nearMissCooldown = Math.max(0, this.state.nearMissCooldown - clampedDt);
    }

    if (playerState.countdownLocked || playerState.paused) {
      this._syncPose();
      return;
    }

    const frame = this.physicsCtrl.sampleTrackAtArcLength(this.state.s, this._sampleOut);
    const surf = getSurfacePhysics(frame.surface);
    const vPhys = this.vehicleProfile.physics;

    // Periodic lane weave & opportunistic obstacle avoidance
    this.laneTimer -= clampedDt;
    if (this.laneTimer <= 0) {
      this.laneTimer = 1.6 + Math.random() * 2.4;
      const apexSide = -Math.sign(frame.signedCurvature || 0) * 0.004;
      this.preferredLane = THREE.MathUtils.clamp(
        apexSide + (Math.random() - 0.5) * 0.0065,
        -0.0068,
        0.0068
      );
    }

    // Opportunistic shortcut selection
    const shortcuts = this.levelDef?.shortcuts || [];
    if (!this.state.activeShortcut) {
      for (const sc of shortcuts) {
        if (Math.abs(frame.lapProgress - sc.entryLapP) < 0.015) {
          if (Math.random() < this.skillCfg.shortcutChance * clampedDt * 8.0) {
            this.state.activeShortcut = sc;
          }
        }
      }
    } else if (
      frame.lapProgress >= this.state.activeShortcut.exitLapP ||
      frame.lapProgress < this.state.activeShortcut.entryLapP - 0.04
    ) {
      this.state.activeShortcut = null;
    }

    let targetLateral = this.preferredLane;
    if (this.state.activeShortcut) {
      const sc = this.state.activeShortcut;
      const progress = THREE.MathUtils.clamp(
        (frame.lapProgress - sc.entryLapP) / Math.max(0.01, sc.exitLapP - sc.entryLapP),
        0,
        1
      );
      targetLateral = sc.lateralOffsetDelta * Math.sin(progress * Math.PI);
    } else {
      // Apex carving
      const apexBias = THREE.MathUtils.clamp(Math.sign(frame.signedCurvature) * 0.0046, -0.0055, 0.0055);
      if (Math.abs(frame.signedCurvature) > 0.45) {
        targetLateral = THREE.MathUtils.lerp(targetLateral, apexBias, 0.65);
      }
    }

    // Subtle stumble mistakes on sharp corners
    if (this.state.stumbleTimer > 0) {
      this.state.stumbleTimer = Math.max(0, this.state.stumbleTimer - clampedDt);
    } else if (Math.abs(frame.signedCurvature) > 1.15 && Math.random() < this.skillCfg.mistakeRate * clampedDt) {
      this.state.stumbleTimer = 0.65;
    }

    // Boost pads & AI boost usage
    if (frame.boostPad > 0 && !this.state.airborne && this.state.boostActive <= 0.1) {
      this.state.boostActive = 0.75;
    } else if (
      !this.state.raceFinished &&
      Math.abs(frame.signedCurvature) < 0.25 &&
      this.state.boostCharge > 0.65 &&
      Math.random() < this.skillCfg.boostUse * clampedDt * 0.6
    ) {
      this.state.boostActive = 0.55;
      this.state.boostCharge = 0.15;
    }

    if (this.state.boostActive > 0) {
      this.state.boostActive = Math.max(0, this.state.boostActive - clampedDt);
    } else {
      this.state.boostCharge = Math.min(1.0, this.state.boostCharge + clampedDt * 0.11);
    }

    // Compute target racing speed + light skill-based rubber banding
    const gapMeters = (playerState.totalProgressMeters || 0) - this.state.totalProgressMeters;
    const rubberFactor = THREE.MathUtils.clamp(
      1.0 + Math.sign(gapMeters) * Math.min(0.11, Math.abs(gapMeters) * 0.03) * (this.skillCfg.rubberBand / 0.06),
      0.92,
      1.11
    );

    const curvSlowdown = THREE.MathUtils.clamp(
      1.0 - (Math.abs(frame.signedCurvature) / 2.2) * (1.0 - this.skillCfg.cornerBrake + 0.18),
      0.66,
      1.0
    );
    const lap3Boost = lap3Escalated ? 1.045 : 1.0;
    const stumbleFactor = this.state.stumbleTimer > 0 ? 0.76 : 1.0;
    const baseMax = 0.195 * vPhys.topSpeedMult * surf.speed * this.basePace * rubberFactor * lap3Boost;
    const targetSpeed = this.state.raceFinished
      ? 0.08
      : (this.state.boostActive > 0 ? baseMax * 1.28 * vPhys.boostPowerMult : baseMax) * curvSlowdown * stumbleFactor;

    const accelRate = this.state.speed < targetSpeed ? 0.28 * vPhys.accelMult : 0.45;
    this.state.speed += THREE.MathUtils.clamp((targetSpeed - this.state.speed) * 3.4, -accelRate, accelRate) * clampedDt * 2.4;
    this.state.speed = THREE.MathUtils.clamp(this.state.speed, 0.02, 0.30);

    // Smooth steering toward target lateral line
    const latDiff = targetLateral - this.state.lateralOffset;
    const maxLatVel = 0.032;
    this.state.lateralOffset += THREE.MathUtils.clamp(latDiff * 4.5, -maxLatVel, maxLatVel) * clampedDt;
    this.state.headingYaw = THREE.MathUtils.lerp(
      this.state.headingYaw,
      THREE.MathUtils.clamp(-latDiff * 18.0, -0.22, 0.22),
      1.0 - Math.exp(-8.0 * clampedDt)
    );
    this.state.steerAngle = THREE.MathUtils.clamp(latDiff * 24.0, -0.4, 0.4);

    // Jump ramps for AI
    const jumpLaunch = THREE.MathUtils.clamp(frame.jumpLaunch || 0, 0, 1);
    if (!this.state.airborne && jumpLaunch > 0.12 && this.state.speed > 0.08) {
      const baseLaunch = (0.021 + 0.017 * THREE.MathUtils.clamp(this.state.speed / 0.2, 0, 1)) * vPhys.jumpMult;
      this.state.hopVel = baseLaunch * (0.78 + 0.9 * jumpLaunch);
      this.state.airborne = true;
    }
    if (this.state.airborne || this.state.hopHeight > 0) {
      this.state.hopHeight += this.state.hopVel * clampedDt;
      this.state.hopVel -= 0.112 * clampedDt;
      if (this.state.hopHeight <= 0 && this.state.hopVel <= 0) {
        this.state.hopHeight = 0;
        this.state.hopVel = 0;
        this.state.airborne = false;
      }
    }

    // Advance arc-length & validate checkpoints + laps
    const prevS = this.state.s;
    const ds = this.state.speed * clampedDt;
    this.state.s = (((this.state.s + ds) % this.totalLength) + this.totalLength) % this.totalLength;

    if (!this.state.raceFinished && !playerState.autopilot) {
      this.state.currentLapTime += clampedDt;
      this.state.totalRaceTime += clampedDt;

      const cpStatus = this.checkpointTracker.update(clampedDt, this.state.s, {
        speed: this.state.speed,
        throttle: 1,
        headingDotTangent: 1,
        airborne: this.state.airborne,
        countdownLocked: false,
      });

      if (cpStatus.canFinishLap && this.state.currentLapTime > 2.5) {
        const distBefore = (((this.startFinishArc - prevS) % this.totalLength) + this.totalLength) % this.totalLength;
        if (distBefore > 0 && distBefore <= Math.max(ds * 1.8, 0.02)) {
          this.state.lapTimes.push(this.state.currentLapTime);
          this.state.currentLapTime = 0;
          this.checkpointTracker.onLapCompleted();
          if (this.state.lapCount < this.maxLaps) {
            this.state.lapCount += 1;
          } else {
            this.state.raceFinished = true;
            this.state.finishTotalTime = this.state.totalRaceTime;
          }
        }
      }
    }

    this._syncPose();
  }
}
