import * as THREE from 'three';
import { OpponentController } from './OpponentController.js';
import { buildMicroKart } from '../scene/MicroKartBuilder.js';
import { buildVehicleProfile } from '../physics/VehicleProfiles.js';

const AI_PAINTS = ['ocean_cyan', 'racing_red', 'volt_lime', 'cobalt_cobalt', 'champagne_gold'];

export class OpponentManager {
  constructor(scene, physicsCtrl, levelDef) {
    this.scene = scene;
    this.physicsCtrl = physicsCtrl;
    this.levelDef = levelDef;
    this.root = new THREE.Group();
    this.root.name = 'ai_opponents_root';
    this.opponents = [];
    this.entries = [];

    const defs = levelDef?.opponents || [];
    defs.forEach((def, idx) => {
      const ctrl = new OpponentController(def, idx, physicsCtrl, levelDef);
      const paintId = AI_PAINTS[idx % AI_PAINTS.length];
      const profile = buildVehicleProfile(def.vehicleId || 'beach_buggy', { paint: paintId });
      // Override primary body tint with opponent signature color
      profile.visual.primaryHex = def.colorHex || profile.visual.primaryHex;
      const kartVisual = buildMicroKart({ isOpponent: true, vehicleProfile: profile });
      kartVisual.group.name = `opponent_kart_${def.id}`;
      this.root.add(kartVisual.group);
      this.opponents.push(ctrl);
      this.entries.push({ ctrl, visual: kartVisual, def });
    });

    this.scene.add(this.root);
    this.syncMeshes(0);
  }

  resetAll() {
    for (const op of this.opponents) {
      op.resetToGrid();
    }
    this.syncMeshes(0);
  }

  step(dt, playerState, lap3Escalated = false) {
    if (playerState.paused || playerState.autopilot) {
      this.root.visible = !playerState.autopilot;
      return;
    }
    this.root.visible = true;

    // 1. Step each AI racer
    for (const op of this.opponents) {
      op.step(dt, playerState, lap3Escalated);
    }

    // 2. Soft AI-to-Player & AI-to-AI bumper collisions + Near-Miss stunts
    const totalLen = this.physicsCtrl.totalLength;
    for (const op of this.opponents) {
      const dsRaw = Math.abs(playerState.s - op.state.s);
      const ds = Math.min(dsRaw, totalLen - dsRaw);
      const dLat = playerState.lateralOffset - op.state.lateralOffset;
      const dh = Math.abs((playerState.hopHeight || 0) - (op.state.hopHeight || 0));

      if (ds < 0.017 && dh < 0.008) {
        if (Math.abs(dLat) < 0.0072) {
          // Physical bumper contact
          const pushSign = dLat >= 0 ? 1 : -1;
          this.physicsCtrl.applyKartBumper(pushSign * 0.0014, -0.012);
          op.state.lateralOffset -= pushSign * 0.0014;
          op.state.speed = Math.max(0.03, op.state.speed - 0.01);
        } else if (
          Math.abs(dLat) < 0.0125 &&
          op.state.nearMissCooldown <= 0 &&
          playerState.speed > 0.14 &&
          !playerState.countdownLocked
        ) {
          // High-speed clean overtake near-miss bonus!
          op.state.nearMissCooldown = 3.0;
          this.physicsCtrl.awardStunt(`NEAR MISS: ${op.name.toUpperCase()}`, 140);
        }
      }
    }

    // AI-to-AI separation
    for (let i = 0; i < this.opponents.length; i++) {
      for (let j = i + 1; j < this.opponents.length; j++) {
        const a = this.opponents[i];
        const b = this.opponents[j];
        const dsRaw = Math.abs(a.state.s - b.state.s);
        const ds = Math.min(dsRaw, totalLen - dsRaw);
        const dLat = a.state.lateralOffset - b.state.lateralOffset;
        if (ds < 0.015 && Math.abs(dLat) < 0.0068) {
          const sign = dLat >= 0 ? 1 : -1;
          a.state.lateralOffset = THREE.MathUtils.clamp(a.state.lateralOffset + sign * 0.001, -0.0085, 0.0085);
          b.state.lateralOffset = THREE.MathUtils.clamp(b.state.lateralOffset - sign * 0.001, -0.0085, 0.0085);
        }
      }
    }

    this.syncMeshes(dt);
  }

  syncMeshes(dt) {
    for (const { ctrl, visual } of this.entries) {
      visual.group.position.copy(ctrl.state.position);
      visual.group.quaternion.copy(ctrl.state.quaternion);
      if (visual.update) {
        visual.update(
          {
            speed: ctrl.state.speed,
            steerAngle: ctrl.state.steerAngle,
            driftAngle: 0,
            boostActive: ctrl.state.boostActive,
            isDrifting: false,
          },
          dt
        );
      }
    }
  }

  getStandings(playerState, playerName = 'YOU') {
    const entries = [
      {
        id: 'player',
        name: playerName,
        isPlayer: true,
        colorHex: '#ff7a1a',
        lapCount: playerState.lapCount,
        raceFinished: Boolean(playerState.raceFinished),
        finishTime: playerState.finishTotalTime,
        progressMeters: playerState.totalProgressMeters || 0,
        lapProgress: playerState.lapProgress || 0,
      },
      ...this.opponents.map((op) => ({
        id: op.id,
        name: op.name,
        isPlayer: false,
        colorHex: `#${new THREE.Color(op.colorHex).getHexString()}`,
        lapCount: op.state.lapCount,
        raceFinished: Boolean(op.state.raceFinished),
        finishTime: op.state.finishTotalTime,
        progressMeters: op.state.totalProgressMeters || 0,
        lapProgress: op.checkpointTracker.getLapProgress(op.state.s),
      })),
    ];

    entries.sort((a, b) => {
      if (a.raceFinished && b.raceFinished) {
        return (a.finishTime || 9999) - (b.finishTime || 9999);
      }
      if (a.raceFinished !== b.raceFinished) {
        return a.raceFinished ? -1 : 1;
      }
      return b.progressMeters - a.progressMeters;
    });

    entries.forEach((e, idx) => {
      e.rank = idx + 1;
    });

    return entries;
  }

  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
    this.opponents = [];
    this.entries = [];
  }
}
