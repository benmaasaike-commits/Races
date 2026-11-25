import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { getSurfacePhysics, normalizeSurfaceId } from './SurfacePhysics.js';
import { buildVehicleProfile } from './VehicleProfiles.js';
import { CheckpointTracker } from '../levels/CheckpointManager.js';

let rapierReadyPromise = null;
function ensureRapierInit() {
  if (!rapierReadyPromise) {
    rapierReadyPromise = RAPIER.init();
  }
  return rapierReadyPromise;
}

/**
 * Initializes the @dimforge/rapier3d-compat 3D Physics World + 60FPS Spline-Assisted
 * Household Stunt Kart Physics Controller with:
 * - All 11 surfaces (SurfacePhysics)
 * - Vehicle archetypes + Garage tuning (VehicleProfiles)
 * - Boost meter, boost pads, and manual boost input
 * - Airborne stunt flips/rolls/spins, landing quality, near-miss & combo multiplier
 * - Ordered checkpoints, wrong-way/stuck detection, checkpoint recovery
 * - Alternate shortcut branches
 * - Clean pause & listener disposal for multi-level switching
 */
export async function createKartPhysicsController(splineData, manifest, roadGeo, options = {}) {
  await ensureRapierInit();

  const gravity = { x: 0.0, y: -9.81, z: 0.0 };
  const world = new RAPIER.World(gravity);

  const worldBounds = manifest?.world_bounds_m || {
    width: 1.1,
    depth: 0.6,
    floor_y: 0.0,
  };
  const floorHalfW = Math.max(0.05, Number(worldBounds.width || 1.1) * 0.5);
  const floorHalfD = Math.max(0.05, Number(worldBounds.depth || 0.6) * 0.5);
  const floorY = Number(worldBounds.floor_y || 0.0);
  const floorBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0.0, floorY - 0.0125, 0.0);
  const floorBody = world.createRigidBody(floorBodyDesc);
  world.createCollider(RAPIER.ColliderDesc.cuboid(floorHalfW, 0.0125, floorHalfD), floorBody);

  if (manifest && Array.isArray(manifest.desk_objects)) {
    for (const obj of manifest.desk_objects) {
      if (obj.id === 'oak_desk_tabletop') continue;
      const c = obj.center_xyz || obj.base_xyz || obj.mat_center_xyz || [0, 0, 0];
      const d =
        obj.dimensions_wdh ||
        obj.panel_dimensions_wdh ||
        obj.head_dimensions_wdh ||
        obj.mat_dimensions_wdh || [0.06, 0.06, 0.06];
      const bDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(c[0], c[1] + d[2] * 0.5, c[2]);
      const body = world.createRigidBody(bDesc);
      world.createCollider(RAPIER.ColliderDesc.cuboid(d[0] * 0.5, d[2] * 0.5, d[1] * 0.5), body);
    }
  }

  if (roadGeo && roadGeo.attributes.position && roadGeo.index) {
    const verts = new Float32Array(roadGeo.attributes.position.array);
    const indices = new Uint32Array(roadGeo.index.array);
    const trackBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.trimesh(verts, indices), trackBody);
  }

  const kartBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0.0, 0.036, 0.255);
  const kartBody = world.createRigidBody(kartBodyDesc);
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.006, 0.004, 0.009).setRestitution(0.4), kartBody);

  // -------------------------------------------------------------------------
  // PERIODIC SPLINE TABLE & SECTOR START ARC-LENGTHS
  // -------------------------------------------------------------------------
  const samples = splineData.samples;
  const N = samples.length;
  const totalLength = splineData.total_length_m || 3.8371;
  const levelDef = options.levelDef || null;
  const maxLaps = levelDef?.laps || 3;
  const trackHalfWidth = (manifest?.scale_system?.track_width_m || 0.022) * 0.5;
  const baseCurbInner = Math.max(0.0068, trackHalfWidth - 0.0032);
  const baseRailLimit = Math.max(0.0080, trackHalfWidth - 0.0020);

  const smoothPositions = samples.map((s) => new THREE.Vector3().fromArray(s.position));
  for (let pass = 0; pass < 2; pass++) {
    const nextP = smoothPositions.map((v) => v.clone());
    for (let i = 0; i < N; i++) {
      const pPrev = smoothPositions[(i - 1 + N) % N];
      const pCurr = smoothPositions[i];
      const pNext = smoothPositions[(i + 1) % N];
      nextP[i].copy(pCurr).multiplyScalar(0.6).addScaledVector(pPrev, 0.2).addScaledVector(pNext, 0.2);
    }
    for (let i = 0; i < N; i++) smoothPositions[i].copy(nextP[i]);
  }

  const smoothTangents = samples.map((s) => new THREE.Vector3().fromArray(s.tangent).normalize());
  const smoothNormals = samples.map((s) => new THREE.Vector3().fromArray(s.normal).normalize());
  const smoothRights = samples.map((s) => new THREE.Vector3().fromArray(s.right).normalize());
  const smoothBanks = samples.map((s) => s.bank_deg || 0);

  for (let pass = 0; pass < 4; pass++) {
    const nextT = smoothTangents.map((v) => v.clone());
    const nextN = smoothNormals.map((v) => v.clone());
    const nextB = smoothBanks.slice();
    const weights = [1, 2, 3, 2, 1];
    for (let i = 0; i < N; i++) {
      nextT[i].set(0, 0, 0);
      nextN[i].set(0, 0, 0);
      let bSum = 0;
      for (let k = -2; k <= 2; k++) {
        const idx = (i + k + N) % N;
        const w = weights[k + 2];
        nextT[i].addScaledVector(smoothTangents[idx], w);
        nextN[i].addScaledVector(smoothNormals[idx], w);
        bSum += smoothBanks[idx] * w;
      }
      nextT[i].normalize();
      nextN[i].normalize();
      nextB[i] = bSum / 9.0;
    }
    for (let i = 0; i < N; i++) {
      smoothTangents[i].copy(nextT[i]);
      smoothRights[i].crossVectors(smoothTangents[i], nextN[i]).normalize();
      smoothNormals[i].crossVectors(smoothRights[i], smoothTangents[i]).normalize();
      smoothBanks[i] = nextB[i];
    }
  }

  const rawCurvatures = new Float32Array(N);
  const smoothCurvatures = new Float32Array(N);
  const _tmpDiff = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const iPrev = (i - 3 + N) % N;
    const iNext = (i + 3) % N;
    _tmpDiff.subVectors(smoothTangents[iNext], smoothTangents[iPrev]);
    rawCurvatures[i] = _tmpDiff.dot(smoothRights[i]) * 8.0;
  }
  for (let i = 0; i < N; i++) {
    let cSum = 0;
    const weights = [1, 2, 3, 2, 1];
    for (let k = -2; k <= 2; k++) {
      cSum += rawCurvatures[(i + k + N) % N] * weights[k + 2];
    }
    smoothCurvatures[i] = cSum / 9.0;
  }

  let startFinishIdx = splineData.start_finish_idx !== undefined ? Math.min(splineData.start_finish_idx, N - 1) : Math.min(646, N - 1);
  let minFinishDist = Infinity;
  const sectorStartArcs = {};

  const requestedStart = manifest?.start_finish_xyz;
  if (Array.isArray(requestedStart) && requestedStart.length >= 3) {
    const [rx, ry, rz] = requestedStart;
    let bestStartDist = Infinity;
    for (let i = 0; i < N; i++) {
      const p = samples[i].position;
      const d2 = (p[0] - rx) ** 2 + (p[1] - ry) ** 2 + (p[2] - rz) ** 2;
      if (d2 < bestStartDist) {
        bestStartDist = d2;
        startFinishIdx = i;
      }
    }
  }

  for (let i = 0; i < N; i++) {
    const s = samples[i];
    if (sectorStartArcs[s.sector] === undefined) {
      sectorStartArcs[s.sector] = s.arc_length_m;
    }
    if (s.sector === 6 && !(Array.isArray(requestedStart) && requestedStart.length >= 3)) {
      const dx = s.position[0] - 0.0183;
      const dz = s.position[2] - 0.255;
      const d2 = dx * dx + dz * dz;
      if (d2 < minFinishDist) {
        minFinishDist = d2;
        startFinishIdx = i;
      }
    }
  }

  const startFinishArc = samples[startFinishIdx].arc_length_m;
  sectorStartArcs[6] = (startFinishArc - 0.025 + totalLength) % totalLength;

  const checkpointTracker = new CheckpointTracker({
    totalLength,
    startFinishArc,
    checkpointsLapP: levelDef?.checkpointsLapP || [0.18, 0.36, 0.56, 0.76, 0.92],
  });

  // Pre-allocated scratch objects
  const _left = new THREE.Vector3();
  const _rotMat = new THREE.Matrix4();
  const _baseQuat = new THREE.Quaternion();
  const _yawQuat = new THREE.Quaternion();
  const _trickEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _trickQuat = new THREE.Quaternion();
  const _sampleOut = {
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

  function sampleTrackAtArcLength(sVal, out = _sampleOut) {
    const wrappedS = ((sVal % totalLength) + totalLength) % totalLength;

    let lo = 0;
    let hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].arc_length_m <= wrappedS) lo = mid;
      else hi = mid - 1;
    }

    const i0 = lo;
    const i1 = (lo + 1) % N;
    const s0 = samples[i0];
    const s1 = samples[i1];

    const arc0 = s0.arc_length_m;
    const arc1 = i1 === 0 ? totalLength : s1.arc_length_m;
    const segLen = Math.max(1e-6, arc1 - arc0);
    const alpha = THREE.MathUtils.clamp((wrappedS - arc0) / segLen, 0, 1);

    out.position.copy(smoothPositions[i0]).lerp(smoothPositions[i1], alpha);
    out.tangent.copy(smoothTangents[i0]).lerp(smoothTangents[i1], alpha).normalize();
    out.right.copy(smoothRights[i0]).lerp(smoothRights[i1], alpha).normalize();
    out.normal.copy(smoothNormals[i0]).lerp(smoothNormals[i1], alpha).normalize();

    out.index = i0;
    out.sector = s0.sector;
    out.bankDeg = THREE.MathUtils.lerp(smoothBanks[i0], smoothBanks[i1], alpha);
    out.signedCurvature = THREE.MathUtils.lerp(smoothCurvatures[i0], smoothCurvatures[i1], alpha);
    out.slope = out.tangent.y;
    out.surface = normalizeSurfaceId(s0.surface || 'plastic');
    out.jumpZone = Number(s0.jump_zone || 0);
    out.jumpLaunch = Number(s0.jump_launch || 0);
    out.boostPad = Number(s0.boost_pad || 0);
    out.lapProgress = ((wrappedS - startFinishArc + totalLength) % totalLength) / totalLength;
    return out;
  }

  // Vehicle Profile + Settings
  let vehicleProfile = options.vehicleProfile || buildVehicleProfile('beach_buggy');
  let steeringSensitivity = options.steeringSensitivity || 1.0;

  // Input Tracking
  const keys = { forward: false, backward: false, left: false, right: false, boost: false };
  const kbKeys = { forward: false, backward: false, left: false, right: false, boost: false };
  const touchKeys = { forward: false, backward: false, left: false, right: false, boost: false };

  const state = {
    s: sectorStartArcs[6],
    lapProgress: 0.0,
    totalProgressMeters: 0.0,
    lateralOffset: 0.0,
    lateralVel: 0.0,
    speed: 0.0,
    headingYaw: 0.0,
    turnRight: 0.0,
    steerSmooth: 0.0,
    steerAngle: 0.0,
    throttle: 0.0,
    isBraking: false,
    accel: 0.0,
    topSpeedMultiplier: 1.0,
    steerInput: 0.0,
    isDrifting: false,
    driftDir: 0,
    driftAngle: 0.0,
    driftChargeTimer: 0.0,
    cornerCleanTimer: 0.0,
    boostCharge: 0.65,
    boostActive: 0.0,
    boostPadCooldown: 0.0,
    hopHeight: 0.0,
    hopVel: 0.0,
    airborne: false,
    jumpCooldown: 0.0,
    jumpCount: 0,
    airTime: 0.0,
    airPitch: 0.0,
    airRoll: 0.0,
    airYaw: 0.0,
    flipsCompleted: 0,
    rollsCompleted: 0,
    spinsCompleted: 0,
    stuntScore: 0,
    stuntCombo: 1,
    stuntComboTimer: 0.0,
    lastStuntEvent: null,
    lastLandingImpulse: 0.0,
    manualJumpRequested: false,
    curbRumble: 0.0,
    railImpactActive: false,
    railHitCooldown: 0.0,
    hazardHitTimer: 0.0,
    downforceG: 1.0,
    surface: 'plastic',
    surfaceId: 'plastic',
    surfaceLabel: 'Coaster Plastic',
    surfaceGripMultiplier: 1.0,
    surfaceSpeedMultiplier: 1.0,
    surfaceParticleColor: 0xe6e8ee,
    surfaceParticleRate: 1.0,
    surfaceTirePitchMult: 1.0,
    activeShortcut: null,
    shortcutsUsedCount: 0,
    shortcutsUsedIds: [],
    autopilot: false,
    victoryCruise: false,
    paused: false,
    raceClockActive: false,
    countdownLocked: false,
    wasCountdownLocked: false,
    launchWindowTimer: 0.0,
    lapCount: 1,
    maxLaps,
    currentLapTime: 0.0,
    totalRaceTime: 0.0,
    lapTimes: [],
    raceFinished: false,
    finishTotalTime: null,
    bestLapTime: null,
    lastLapTime: null,
    sector: 6,
    bankDeg: 0.0,
    altitudeMm: 35.0,
    activeKeysStr: 'NONE',
    lastRoadTurnDeg: 0.0,
    lastSteerTurnDeg: 0.0,
    signedCurvature: 0.0,
    distToLeftRailMm: 9.0,
    distToRightRailMm: 9.0,
    railZone: 'TRACK',
    angledIntoRail: false,
    steeringAway: false,
    isWrongWay: false,
    isStuck: false,
    nextCheckpointIndex: 0,
    totalCheckpoints: checkpointTracker.checkpointsLapP.length,
    position: new THREE.Vector3(0, 0.035, 0.255),
    tangent: new THREE.Vector3(-1, 0, 0),
    right: new THREE.Vector3(0, 0, -1),
    normal: new THREE.Vector3(0, 1, 0),
    quaternion: new THREE.Quaternion(),
  };

  let onLapCompleteCallback = null;
  let onModeChangeCallback = null;
  let onRaceFinishCallback = null;
  let onRailImpactCallback = null;
  let onBoostCallback = null;
  let onJumpCallback = null;
  let onLandCallback = null;
  let onStuntCallback = null;
  let onCheckpointCallback = null;
  let onShortcutCallback = null;
  let onHazardCallback = null;

  function computeActiveKeysStr() {
    return (
      [keys.forward && 'W', keys.left && 'A', keys.backward && 'S', keys.right && 'D', keys.boost && 'BOOST']
        .filter(Boolean)
        .join('+') || 'NONE'
    );
  }

  function computeRailZone(latOffset, curbLimit = baseCurbInner, railLimit = baseRailLimit) {
    if (latOffset <= -railLimit + 0.0001) return 'L-RAIL';
    if (latOffset >= railLimit - 0.0001) return 'R-RAIL';
    if (latOffset <= -curbLimit) return 'L-CURB';
    if (latOffset >= curbLimit) return 'R-CURB';
    return 'TRACK';
  }

  function getShortcutCenterAndLimits(lapP) {
    if (!state.activeShortcut) {
      return { branchCenter: 0, curbLimit: baseCurbInner, railLimit: baseRailLimit };
    }
    const sc = state.activeShortcut;
    const span = sc.exitLapP - sc.entryLapP;
    const progress = THREE.MathUtils.clamp((lapP - sc.entryLapP) / Math.max(0.01, span), 0, 1);
    const bell = Math.sin(progress * Math.PI);
    return {
      branchCenter: sc.lateralOffsetDelta * bell,
      curbLimit: baseCurbInner * 0.85,
      railLimit: baseRailLimit * 0.9,
    };
  }

  function syncPoseFromSpline() {
    const newFrame = sampleTrackAtArcLength(state.s);
    state.sector = newFrame.sector;
    state.lapProgress = newFrame.lapProgress;
    state.bankDeg = newFrame.bankDeg;
    state.slope = newFrame.slope;
    state.curvature = Math.abs(newFrame.signedCurvature);
    state.signedCurvature = newFrame.signedCurvature;
    const { branchCenter, curbLimit, railLimit } = getShortcutCenterAndLimits(newFrame.lapProgress);
    const relLat = state.lateralOffset - branchCenter;
    state.distToLeftRailMm = (relLat - -railLimit) * 1000;
    state.distToRightRailMm = (railLimit - relLat) * 1000;
    state.railZone = computeRailZone(relLat, curbLimit, railLimit);
    state.activeKeysStr = computeActiveKeysStr();
    state.tangent.copy(newFrame.tangent);
    state.right.copy(newFrame.right);
    state.normal.copy(newFrame.normal);

    state.downforceG =
      1.0 +
      (state.speed * state.speed) / 0.26 +
      Math.abs(Math.sin(THREE.MathUtils.degToRad(newFrame.bankDeg))) * 0.65;

    const surface = getSurfacePhysics(newFrame.surface);
    const rumbleLift =
      state.curbRumble > 0 || surface.rumble > 0.2
        ? Math.abs(Math.sin(state.s * 620.0)) * 0.00026 * Math.max(state.curbRumble, surface.rumble)
        : 0.0;

    const rideBias = vehicleProfile?.visual?.rideHeightBias || 0.0;
    state.position
      .copy(newFrame.position)
      .addScaledVector(newFrame.right, state.lateralOffset)
      .addScaledVector(newFrame.normal, 0.0003 + rideBias + rumbleLift + state.hopHeight);

    state.altitudeMm = Math.max(0, state.position.y * 1000.0);

    _left.crossVectors(newFrame.normal, newFrame.tangent).normalize();
    _rotMat.makeBasis(_left, newFrame.normal, newFrame.tangent);
    _baseQuat.setFromRotationMatrix(_rotMat);
    _yawQuat.setFromAxisAngle(newFrame.normal, state.headingYaw);
    state.quaternion.copy(_yawQuat.multiply(_baseQuat));

    // Apply airborne stunt rotation visually in local chassis space
    if (state.airborne && (Math.abs(state.airPitch) > 0.001 || Math.abs(state.airRoll) > 0.001 || Math.abs(state.airYaw) > 0.001)) {
      _trickEuler.set(state.airPitch, state.airYaw, state.airRoll, 'YXZ');
      _trickQuat.setFromEuler(_trickEuler);
      state.quaternion.multiply(_trickQuat);
    }

    state.totalProgressMeters = checkpointTracker.getTotalProgressMeters(
      state.lapCount,
      state.s,
      state.raceFinished
    );
  }

  syncPoseFromSpline();

  function awardStunt(label, basePoints, emitCallback = true) {
    if (state.stuntComboTimer > 0) {
      state.stuntCombo = Math.min(6, state.stuntCombo + 1);
    } else {
      state.stuntCombo = 1;
    }
    state.stuntComboTimer = 3.2;
    const awarded = Math.round(basePoints * state.stuntCombo);
    state.stuntScore += awarded;
    state.boostCharge = Math.min(1.0, state.boostCharge + 0.14);
    state.lastStuntEvent = {
      label,
      points: awarded,
      combo: state.stuntCombo,
      timestamp: Date.now(),
    };
    if (emitCallback && onStuntCallback) {
      onStuntCallback(state.lastStuntEvent, state.stuntScore);
    }
    return awarded;
  }

  function setAutopilot(val) {
    const nextVal = Boolean(val);
    const changed = state.autopilot !== nextVal;
    state.autopilot = nextVal;
    if (nextVal) {
      state.victoryCruise = false;
      state.raceFinished = false;
      state.raceClockActive = false;
      state.totalRaceTime = 0.0;
      state.currentLapTime = 0.0;
      state.lapCount = 1;
      state.lapTimes = [];
      state.finishTotalTime = null;
      state.cornerCleanTimer = 0.0;
      state.railImpactActive = false;
      state.railHitCooldown = 0.0;
      if (state.speed < 0.1) state.speed = 0.187;
    }
    if (changed && onModeChangeCallback) onModeChangeCallback(nextVal);
  }

  function clearKinematicsAt(targetArc, lateral = 0.0) {
    state.s = targetArc;
    state.lateralOffset = lateral;
    state.lateralVel = 0.0;
    state.headingYaw = 0.0;
    state.turnRight = 0.0;
    state.steerSmooth = 0.0;
    state.steerAngle = 0.0;
    state.steerInput = 0.0;
    state.throttle = 0.0;
    state.isBraking = false;
    state.accel = 0.0;
    state.driftAngle = 0.0;
    state.isDrifting = false;
    state.driftDir = 0;
    state.driftChargeTimer = 0.0;
    state.cornerCleanTimer = 0.0;
    state.railImpactActive = false;
    state.railHitCooldown = 0.0;
    state.hazardHitTimer = 0.0;
    state.angledIntoRail = false;
    state.steeringAway = false;
    state.lastRoadTurnDeg = 0.0;
    state.lastSteerTurnDeg = 0.0;
    state.boostActive = 0.0;
    state.hopHeight = 0.0;
    state.hopVel = 0.0;
    state.airborne = false;
    state.jumpCooldown = 0.0;
    state.airTime = 0.0;
    state.airPitch = 0.0;
    state.airRoll = 0.0;
    state.airYaw = 0.0;
    state.flipsCompleted = 0;
    state.rollsCompleted = 0;
    state.spinsCompleted = 0;
    state.manualJumpRequested = false;
    state.lastLandingImpulse = 0.0;
    state.activeShortcut = null;
    state.isWrongWay = false;
    state.isStuck = false;
  }

  function teleportToSector(sectorNum) {
    const targetArc = sectorStartArcs[sectorNum] ?? sectorStartArcs[6] ?? 0.0;
    clearKinematicsAt(targetArc, 0.0);
    state.speed = state.autopilot || state.victoryCruise ? 0.187 : 0.0;
    syncPoseFromSpline();
  }

  function recoverToCheckpoint() {
    if (state.raceFinished || state.countdownLocked) return;
    const targetArc = checkpointTracker.getRecoveryArc();
    clearKinematicsAt(targetArc, 0.0);
    state.speed = 0.06;
    checkpointTracker.wrongWayTimer = 0;
    checkpointTracker.stuckTimer = 0;
    syncPoseFromSpline();
  }

  function resetToStart() {
    state.victoryCruise = false;
    state.raceFinished = false;
    state.totalRaceTime = 0.0;
    state.currentLapTime = 0.0;
    state.lapCount = 1;
    state.lapTimes = [];
    state.finishTotalTime = null;
    state.bestLapTime = null;
    state.lastLapTime = null;
    state.raceClockActive = false;
    state.countdownLocked = false;
    state.wasCountdownLocked = false;
    state.launchWindowTimer = 0.0;
    state.boostCharge = 0.65;
    state.stuntScore = 0;
    state.stuntCombo = 1;
    state.stuntComboTimer = 0.0;
    state.lastStuntEvent = null;
    state.jumpCount = 0;
    state.shortcutsUsedCount = 0;
    state.shortcutsUsedIds = [];
    checkpointTracker.reset();
    state.nextCheckpointIndex = 0;
    teleportToSector(6);
  }

  function notifyLightsOut() {
    state.countdownLocked = false;
    state.wasCountdownLocked = false;
    state.raceClockActive = true;
    state.launchWindowTimer = 0.35;
    if (!state.autopilot && !state.victoryCruise && keys.forward) {
      state.boostActive = Math.max(state.boostActive, 0.8);
      state.launchWindowTimer = 0.0;
      if (onBoostCallback) onBoostCallback('grid_launch');
    }
  }

  function triggerManualBoost() {
    if (state.paused || state.countdownLocked || state.raceFinished || state.autopilot) return false;
    if (state.boostCharge < 0.18) return false;
    const isFresh = state.boostActive <= 0.05;
    state.boostActive = Math.max(state.boostActive, 0.45);
    if (isFresh && onBoostCallback) onBoostCallback('manual');
    return true;
  }

  function syncCombinedKeys() {
    keys.forward = Boolean(kbKeys.forward || touchKeys.forward);
    keys.backward = Boolean(kbKeys.backward || touchKeys.backward);
    keys.left = Boolean(kbKeys.left || touchKeys.left);
    keys.right = Boolean(kbKeys.right || touchKeys.right);
    keys.boost = Boolean(kbKeys.boost || touchKeys.boost);
    state.activeKeysStr = computeActiveKeysStr();
  }

  function setTouchKey(dir, isDown) {
    if (!(dir in touchKeys)) return;
    const nextDown = Boolean(isDown);
    touchKeys[dir] = nextDown;
    if (nextDown && state.autopilot) setAutopilot(false);
    syncCombinedKeys();
  }

  function clearTouchKeys() {
    touchKeys.forward = false;
    touchKeys.backward = false;
    touchKeys.left = false;
    touchKeys.right = false;
    touchKeys.boost = false;
    syncCombinedKeys();
  }

  function onKeyDown(e) {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !e.target.readOnly) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') {
      kbKeys.forward = true;
      if (state.autopilot) setAutopilot(false);
    } else if (code === 'KeyS' || code === 'ArrowDown') {
      kbKeys.backward = true;
      if (state.autopilot) setAutopilot(false);
    } else if (code === 'KeyA' || code === 'ArrowLeft') {
      kbKeys.left = true;
      if (state.autopilot) setAutopilot(false);
    } else if (code === 'KeyD' || code === 'ArrowRight') {
      kbKeys.right = true;
      if (state.autopilot) setAutopilot(false);
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE' || code === 'KeyB') {
      kbKeys.boost = true;
      if (!e.repeat) triggerManualBoost();
      if (state.autopilot) setAutopilot(false);
    } else if (code === 'Space') {
      if (!e.repeat) state.manualJumpRequested = true;
      e.preventDefault();
      if (state.autopilot) setAutopilot(false);
    } else if (code === 'KeyR') {
      if (!e.repeat) recoverToCheckpoint();
    }
    syncCombinedKeys();
  }

  function onKeyUp(e) {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') kbKeys.forward = false;
    else if (code === 'KeyS' || code === 'ArrowDown') kbKeys.backward = false;
    else if (code === 'KeyA' || code === 'ArrowLeft') kbKeys.left = false;
    else if (code === 'KeyD' || code === 'ArrowRight') kbKeys.right = false;
    else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE' || code === 'KeyB') kbKeys.boost = false;
    syncCombinedKeys();
  }

  function onWindowBlur() {
    kbKeys.forward = false;
    kbKeys.backward = false;
    kbKeys.left = false;
    kbKeys.right = false;
    kbKeys.boost = false;
    clearTouchKeys();
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
  }

  function applyHazardHit(severity = 0.55, pushLateral = 0.0025) {
    if (state.hazardHitTimer > 0 || state.raceFinished || state.autopilot) return false;
    const resist = vehicleProfile?.physics?.impactResist || 1.0;
    const adjSeverity = THREE.MathUtils.clamp(severity / resist, 0.25, 1.0);
    state.hazardHitTimer = 0.55;
    state.speed *= 1.0 - 0.36 * adjSeverity;
    state.boostActive = 0.0;
    state.hopVel = Math.max(state.hopVel, 0.011 * adjSeverity);
    state.headingYaw = THREE.MathUtils.clamp(state.headingYaw + (pushLateral >= 0 ? 0.18 : -0.18), -0.35, 0.35);
    state.stuntCombo = 1;
    state.stuntComboTimer = 0;
    if (onHazardCallback) onHazardCallback(adjSeverity);
    return true;
  }

  function applyKartBumper(lateralPush = 0.0018, speedDelta = -0.015) {
    if (state.countdownLocked || state.raceFinished) return;
    const resist = vehicleProfile?.physics?.impactResist || 1.0;
    state.lateralOffset += lateralPush / Math.max(0.7, resist);
    state.speed = Math.max(0.02, state.speed + speedDelta / resist);
    state.hopVel = Math.max(state.hopVel, 0.004);
  }

  // -------------------------------------------------------------------------
  // 60FPS PHYSICS STEP
  // -------------------------------------------------------------------------
  function stepPhysics(dt) {
    if (state.paused) return state;

    const clampedDt = Math.min(dt, 0.05);
    const prevSpeed = state.speed;
    const frame = sampleTrackAtArcLength(state.s);
    state.activeKeysStr = computeActiveKeysStr();
    state.signedCurvature = frame.signedCurvature;
    state.lapProgress = frame.lapProgress;

    if (state.stuntComboTimer > 0) {
      state.stuntComboTimer = Math.max(0, state.stuntComboTimer - clampedDt);
      if (state.stuntComboTimer === 0) state.stuntCombo = 1;
    }
    if (state.hazardHitTimer > 0) {
      state.hazardHitTimer = Math.max(0, state.hazardHitTimer - clampedDt);
    }
    if (state.boostPadCooldown > 0) {
      state.boostPadCooldown = Math.max(0, state.boostPadCooldown - clampedDt);
    }
    if (state.railHitCooldown > 0) {
      state.railHitCooldown = Math.max(0.0, state.railHitCooldown - clampedDt);
    }

    // Surface Physics (all 11 household materials + vehicle offroad adaptation)
    const surf = getSurfacePhysics(frame.surface);
    const vPhys = vehicleProfile?.physics || {};
    const offroadBonus = ['carpet', 'fabric', 'mattress', 'cardboard'].includes(surf.id)
      ? vPhys.surfaceOffroadBonus || 0
      : 0;

    state.surface = surf.id;
    state.surfaceId = surf.id;
    state.surfaceLabel = surf.label;
    state.surfaceGripMultiplier = THREE.MathUtils.clamp(surf.grip * (vPhys.gripMult || 1.0), 0.45, 1.45);
    state.surfaceSpeedMultiplier = THREE.MathUtils.clamp(surf.speed + offroadBonus, 0.62, 1.18);
    state.surfaceParticleColor = surf.particleColor;
    state.surfaceParticleRate = surf.particleRate;
    state.surfaceTirePitchMult = surf.tirePitchMult;

    const vehTopMult = vPhys.topSpeedMult || 1.0;
    const vehAccelMult = vPhys.accelMult || 1.0;
    const vehBoostPower = vPhys.boostPowerMult || 1.0;
    const vehBoostCharge = vPhys.boostChargeMult || 1.0;
    const vehJumpMult = vPhys.jumpMult || 1.0;
    const vehAirControl = vPhys.airControlMult || 1.0;
    const vehDriftSlip = vPhys.driftSlipMult || 1.0;

    const manualMaxSpeed = 0.195 * state.topSpeedMultiplier * vehTopMult * state.surfaceSpeedMultiplier;
    const boostMaxSpeed = 0.289 * state.topSpeedMultiplier * vehTopMult * vehBoostPower * Math.max(0.88, state.surfaceSpeedMultiplier);
    const autopilotCruiseSpeed = 0.204 * state.topSpeedMultiplier * vehTopMult;
    const manualAccel = 0.204 * vehAccelMult * surf.accel;

    // F1 Grid Launch Surge
    if (state.countdownLocked) {
      state.wasCountdownLocked = true;
      state.launchWindowTimer = 0.0;
    } else if (state.wasCountdownLocked) {
      state.wasCountdownLocked = false;
      state.launchWindowTimer = 0.35;
    }
    if (state.launchWindowTimer > 0) {
      if (!state.autopilot && !state.victoryCruise && keys.forward) {
        state.boostActive = Math.max(state.boostActive, 0.8);
        state.launchWindowTimer = 0.0;
        if (onBoostCallback) onBoostCallback('grid_launch');
      } else {
        state.launchWindowTimer = Math.max(0.0, state.launchWindowTimer - clampedDt);
      }
    }

    // Spline Boost Pad Trigger
    if (frame.boostPad > 0 && state.boostPadCooldown <= 0 && !state.airborne && !state.countdownLocked) {
      state.boostPadCooldown = 0.75;
      state.boostActive = Math.max(state.boostActive, 0.95);
      state.boostCharge = Math.min(1.0, state.boostCharge + 0.22);
      if (onBoostCallback) onBoostCallback('pad');
    }

    // Manual continuous Boost key consumption
    if (!state.autopilot && !state.countdownLocked && !state.raceFinished && keys.boost && state.boostCharge > 0.02) {
      const wasActive = state.boostActive > 0.05;
      state.boostActive = Math.max(state.boostActive, 0.12);
      state.boostCharge = Math.max(0.0, state.boostCharge - clampedDt * 0.55);
      if (!wasActive && onBoostCallback) onBoostCallback('manual');
    }

    if (state.boostActive > 0) {
      state.boostActive = Math.max(0.0, state.boostActive - clampedDt);
    } else if (!state.isDrifting) {
      state.boostCharge = Math.min(1.0, state.boostCharge + clampedDt * 0.065 * vehBoostCharge);
    }

    const isAiCruise = state.autopilot;
    let throttle = 0.0;
    let turnRight = 0.0;

    if (isAiCruise) {
      throttle = 1.0;
      const idealApexOffset = THREE.MathUtils.clamp(-frame.signedCurvature * 0.0005, -0.0014, 0.0014);
      const latError = idealApexOffset - state.lateralOffset;
      turnRight = THREE.MathUtils.clamp(latError * 36.0, -0.35, 0.35);
      state.steerSmooth = turnRight;
      const targetAutoYaw = THREE.MathUtils.clamp(-turnRight * 0.14, -0.14, 0.14);
      state.headingYaw = THREE.MathUtils.lerp(state.headingYaw, targetAutoYaw, 1.0 - Math.exp(-10.5 * clampedDt));
      if (Math.abs(frame.signedCurvature) > 0.52 && state.speed > 0.1) {
        state.isDrifting = true;
        state.driftDir = Math.sign(frame.signedCurvature) || 1;
        state.driftAngle = THREE.MathUtils.lerp(state.driftAngle, -state.driftDir * 0.2, 1.0 - Math.exp(-8.0 * clampedDt));
      } else {
        state.isDrifting = false;
        state.driftDir = 0;
        state.driftAngle = THREE.MathUtils.lerp(state.driftAngle, 0.0, 1.0 - Math.exp(-8.0 * clampedDt));
      }
      if (frame.sector === 6 && state.boostCharge > 0.45) {
        state.boostActive = 0.45;
      }
    } else if (state.raceFinished) {
      throttle = 0.0;
      turnRight = 0.0;
      state.boostActive = 0.0;
      state.isDrifting = false;
      state.driftDir = 0;
      const stopAlpha = 1.0 - Math.exp(-8.0 * clampedDt);
      state.headingYaw = THREE.MathUtils.lerp(state.headingYaw, 0.0, stopAlpha);
      state.driftAngle = THREE.MathUtils.lerp(state.driftAngle, 0.0, stopAlpha);
    } else {
      if (keys.forward) throttle += 1.0;
      if (keys.backward) throttle -= 1.0;
      turnRight = ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * steeringSensitivity;
    }

    state.throttle = throttle;
    state.isBraking = !isAiCruise && throttle < -0.15 && state.speed > 0.015;

    const sWrapped = ((state.s % totalLength) + totalLength) % totalLength;
    const curvatureNorm = THREE.MathUtils.clamp(Math.abs(frame.signedCurvature) / 1.25, 0.0, 1.0);
    const slopeSpeedDelta = THREE.MathUtils.clamp(
      frame.slope > 0 ? -frame.slope * 0.68 : -frame.slope * 0.42,
      -0.25,
      0.18
    );

    if (isAiCruise) {
      const cornerSpeedFactor = THREE.MathUtils.clamp(1.0 - curvatureNorm * 0.24 + slopeSpeedDelta, 0.58, 1.12);
      const targetAutoSpeed =
        state.boostActive > 0 && (frame.sector === 6 || state.victoryCruise)
          ? boostMaxSpeed * 0.88
          : autopilotCruiseSpeed * cornerSpeedFactor;
      const autoAccel = THREE.MathUtils.clamp((targetAutoSpeed - state.speed) * 4.2, -0.95, 0.48);
      state.speed = THREE.MathUtils.clamp(state.speed + (autoAccel - frame.slope * 0.16) * clampedDt, 0.0, boostMaxSpeed);
    } else {
      const dynamicManualTopFactor = THREE.MathUtils.clamp(1.0 + slopeSpeedDelta * 0.45, 0.86, 1.10);
      const currentManualMaxSpeed = (state.boostActive > 0 ? boostMaxSpeed : manualMaxSpeed) * dynamicManualTopFactor;
      if (throttle === 0) {
        const decel = (1.45 * surf.rollingDrag) * clampedDt;
        if (Math.abs(state.speed) <= decel) state.speed = 0.0;
        else state.speed -= Math.sign(state.speed) * decel;
      } else {
        const gravitySlopeAccel = -frame.slope * 0.22;
        let engineAccel = 0.0;
        if (throttle > 0) {
          engineAccel =
            state.speed < -0.01
              ? 1.25 * throttle
              : (state.boostActive > 0 ? 0.38 * vehBoostPower : manualAccel) * throttle;
        } else {
          engineAccel = state.speed > 0.01 ? 1.35 * throttle : 0.19 * throttle;
        }
        state.speed += (engineAccel + gravitySlopeAccel) * clampedDt;
        if (state.speed > currentManualMaxSpeed) {
          state.speed = THREE.MathUtils.lerp(state.speed, currentManualMaxSpeed, 1.0 - Math.exp(-8.5 * clampedDt));
        } else {
          state.speed = Math.max(-0.12 * state.topSpeedMultiplier, state.speed);
        }
      }
    }

    if (state.countdownLocked) state.speed = 0.0;
    state.accel = (state.speed - prevSpeed) / Math.max(0.001, clampedDt);

    const apexFactor = isAiCruise
      ? 1.0
      : THREE.MathUtils.clamp(1.0 - frame.signedCurvature * state.lateralOffset * 16.0, 0.88, 1.14);

    // Steering & heading
    if (!isAiCruise) {
      const prevYaw = state.headingYaw;
      state.steerSmooth = THREE.MathUtils.lerp(
        state.steerSmooth,
        THREE.MathUtils.clamp(turnRight, -1.35, 1.35),
        1.0 - Math.exp(-(turnRight !== 0 ? 16.0 : 20.0) * clampedDt)
      );
      const speedRatio = THREE.MathUtils.clamp(Math.abs(state.speed) / Math.max(0.05, manualMaxSpeed), 0.0, 1.15);
      const steerSpeedFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / 0.11, 0.25, 1.0);
      const slipScale = surf.driftSlip * vehDriftSlip;
      const roadDriftYaw =
        Math.tanh(frame.signedCurvature * 0.55) * 0.29 * Math.max(0.25, speedRatio) * Math.min(1.35, 0.72 + 0.28 * slipScale);
      const isSteeringWithCorner = turnRight !== 0 && turnRight * frame.signedCurvature > 0.2;
      const isWrongWaySteer = turnRight !== 0 && turnRight * frame.signedCurvature < -0.2;
      const insideProgress = Math.sign(turnRight) * state.lateralOffset;
      const apexTargetOffset = baseCurbInner * 0.74;

      let targetYaw = 0.0;
      if (Math.abs(turnRight) < 0.01) {
        targetYaw = roadDriftYaw;
      } else if (isSteeringWithCorner) {
        const distToApex = apexTargetOffset - insideProgress;
        const apexSteerFactor = THREE.MathUtils.clamp(distToApex / 0.0045, -0.45, 1.0);
        const inwardCarveYaw = -state.steerSmooth * 0.21 * steerSpeedFactor * apexSteerFactor;
        targetYaw = roadDriftYaw * (1.0 - Math.min(1.0, Math.abs(state.steerSmooth))) + inwardCarveYaw;
      } else if (isWrongWaySteer) {
        targetYaw = roadDriftYaw - state.steerSmooth * 0.2 * steerSpeedFactor;
      } else {
        targetYaw = roadDriftYaw - state.steerSmooth * 0.185 * steerSpeedFactor;
      }
      targetYaw = THREE.MathUtils.clamp(targetYaw, -0.36, 0.36);

      const yawResponseRate = turnRight !== 0 ? 11.5 : 10.5;
      const nextYaw = THREE.MathUtils.lerp(prevYaw, targetYaw, 1.0 - Math.exp(-yawResponseRate * clampedDt));
      const roadOnlyYaw = THREE.MathUtils.lerp(prevYaw, roadDriftYaw, 1.0 - Math.exp(-yawResponseRate * clampedDt));
      state.headingYaw = THREE.MathUtils.clamp(nextYaw, -0.44, 0.44);
      state.lastRoadTurnDeg = ((roadOnlyYaw - prevYaw) * 180) / Math.PI;
      state.lastSteerTurnDeg = ((nextYaw - roadOnlyYaw) * 180) / Math.PI;
    } else {
      state.lastRoadTurnDeg = 0.0;
      state.lastSteerTurnDeg = 0.0;
    }

    state.turnRight = turnRight;
    state.steerAngle = -THREE.MathUtils.clamp(isAiCruise ? turnRight : state.steerSmooth, -1.2, 1.2) * 0.45;
    state.steerInput = THREE.MathUtils.lerp(state.steerInput, THREE.MathUtils.clamp(turnRight, -1.2, 1.2), 1.0 - Math.exp(-12.0 * clampedDt));

    // Drift detection & Boost charge
    if (!isAiCruise) {
      const driftCurvMin = surf.id === 'tile' || surf.id === 'glass' ? 0.2 : 0.3;
      if (Math.abs(state.steerInput) > 0.35 && Math.abs(frame.signedCurvature) > driftCurvMin && state.speed > 0.10 && !state.airborne) {
        state.isDrifting = true;
        state.driftDir = Math.sign(turnRight) || Math.sign(state.steerInput) || 1;
        state.driftAngle = THREE.MathUtils.lerp(
          state.driftAngle,
          -state.driftDir * 0.18 * Math.min(1.4, surf.driftSlip * vehDriftSlip),
          1.0 - Math.exp(-10.0 * clampedDt)
        );
        state.boostCharge = Math.min(1.0, state.boostCharge + clampedDt * 0.34 * vehBoostCharge);
      } else {
        state.isDrifting = false;
        state.driftDir = 0;
        state.driftAngle = THREE.MathUtils.lerp(state.driftAngle, 0.0, 1.0 - Math.exp(-11.0 * clampedDt));
      }

      if (state.railImpactActive || state.speed <= 0.08 || Math.abs(state.lateralOffset) >= baseRailLimit) {
        state.cornerCleanTimer = 0.0;
      } else if (Math.abs(frame.signedCurvature) > 0.35 && state.speed > 0.11) {
        state.cornerCleanTimer += clampedDt;
      } else if (Math.abs(frame.signedCurvature) < 0.26) {
        if (state.cornerCleanTimer >= 0.42 && throttle > 0) {
          state.boostActive = Math.max(state.boostActive, 0.65);
          state.cornerCleanTimer = 0.0;
          if (onBoostCallback) onBoostCallback('apex_exit');
        } else {
          state.cornerCleanTimer = Math.max(0.0, state.cornerCleanTimer - clampedDt * 2.0);
        }
      }
    }

    // Shortcut branch detection & guidance
    const shortcuts = levelDef?.shortcuts || [];
    if (!state.activeShortcut && !state.autopilot && !state.raceFinished) {
      for (const sc of shortcuts) {
        if (Math.abs(frame.lapProgress - sc.entryLapP) < 0.028) {
          const steeringIntoEntry = turnRight * sc.entrySide > 0.15 || state.lateralOffset * sc.entrySide > baseCurbInner * 0.45;
          if (steeringIntoEntry && state.speed > 0.07) {
            state.activeShortcut = sc;
            state.shortcutsUsedCount += 1;
            if (!state.shortcutsUsedIds.includes(sc.id)) {
              state.shortcutsUsedIds.push(sc.id);
            }
            awardStunt(`SHORTCUT: ${sc.name.toUpperCase()}`, 250);
            if (onShortcutCallback) onShortcutCallback(sc);
            break;
          }
        }
      }
    } else if (state.activeShortcut) {
      const sc = state.activeShortcut;
      if (frame.lapProgress >= sc.exitLapP || frame.lapProgress < sc.entryLapP - 0.04) {
        state.activeShortcut = null;
      }
    }

    const { branchCenter, curbLimit, railLimit } = getShortcutCenterAndLimits(frame.lapProgress);

    // Lateral velocity & guidance along shortcut branch
    let lateralDot = isAiCruise
      ? state.speed * -Math.sin(state.headingYaw) + turnRight * 0.024
      : state.speed * -Math.sin(state.headingYaw) * 0.82;
    const lateralGripResponse = THREE.MathUtils.clamp(0.68 + 0.32 * state.surfaceGripMultiplier, 0.48, 1.12);
    lateralDot *= lateralGripResponse;

    if (state.activeShortcut) {
      const targetCenter = branchCenter;
      lateralDot += (targetCenter - state.lateralOffset) * 5.2;
    }

    if (state.airborne) {
      lateralDot += state.steerInput * 0.018 * vehAirControl;
      lateralDot *= 0.22;
    }
    state.lateralVel = lateralDot;
    state.lateralOffset += lateralDot * clampedDt;

    // Curbs & Guardrail collision relative to current branch center
    state.curbRumble = 0.0;
    const relLat = state.lateralOffset - branchCenter;
    const absLat = Math.abs(relLat);
    const signLatCurrent = Math.sign(relLat) || 1;
    const isInsideApexRail = Math.abs(frame.signedCurvature) > 0.35 && signLatCurrent * frame.signedCurvature > 0;
    state.angledIntoRail =
      absLat >= curbLimit &&
      !isInsideApexRail &&
      ((signLatCurrent > 0 && state.headingYaw < -0.05) || (signLatCurrent < 0 && state.headingYaw > 0.05));
    state.steeringAway =
      absLat >= curbLimit &&
      ((signLatCurrent > 0 && turnRight < 0) || (signLatCurrent < 0 && turnRight > 0));

    if (state.airborne) {
      state.headingYaw = THREE.MathUtils.clamp(state.headingYaw - state.steerInput * 0.55 * clampedDt, -0.7, 0.7);
      state.lateralOffset = branchCenter + THREE.MathUtils.clamp(relLat, -railLimit * 1.35, railLimit * 1.35);
    }

    if (absLat < railLimit - 0.0004 || state.airborne) {
      state.railImpactActive = false;
    }

    if (absLat >= curbLimit && absLat < railLimit) {
      state.curbRumble = THREE.MathUtils.clamp((absLat - curbLimit) / Math.max(0.0005, railLimit - curbLimit), 0.0, 1.0);
      if (!isAiCruise && !isInsideApexRail) {
        state.speed *= 1.0 - 0.12 * state.curbRumble * clampedDt;
      }
    } else if (absLat >= railLimit) {
      const signLat = Math.sign(relLat) || 1;
      state.lateralOffset = branchCenter + signLat * railLimit;
      state.lateralVel = 0.0;

      if (!isAiCruise) {
        const insideApexContact = Math.abs(frame.signedCurvature) > 0.35 && signLat * frame.signedCurvature > 0;
        const steeringAway = (signLat > 0 && turnRight < 0) || (signLat < 0 && turnRight > 0);
        const steeringIntoWall = (signLat > 0 && turnRight > 0) || (signLat < 0 && turnRight < 0);

        if (insideApexContact && !steeringIntoWall) {
          state.lateralOffset = branchCenter + signLat * (railLimit - 0.0005);
          state.headingYaw = signLat > 0 ? Math.max(0.0, state.headingYaw) : Math.min(0.0, state.headingYaw);
          state.curbRumble = 0.5;
          state.angledIntoRail = false;
          state.steeringAway = steeringAway;
        } else {
          const wallIncidenceRad = -signLat * state.headingYaw;
          const hardCrashIntoWall =
            wallIncidenceRad >= 0.165 || (steeringIntoWall && Math.abs(frame.signedCurvature) < 0.35);

          if (!hardCrashIntoWall && !steeringAway) {
            state.lateralOffset = branchCenter + signLat * (railLimit - 0.0006);
            state.headingYaw = signLat * 0.065;
            state.curbRumble = 0.85;
            state.isDrifting = true;
            state.driftDir = -signLat;
            state.angledIntoRail = false;
            state.steeringAway = false;
            if (state.railHitCooldown <= 0.0) {
              state.railHitCooldown = 0.22;
              state.speed *= 0.88;
              state.hopVel = Math.max(state.hopVel, 0.005);
              if (onRailImpactCallback) onRailImpactCallback(0.28);
            }
          } else {
            state.boostActive = 0.0;
            state.cornerCleanTimer = 0.0;
            state.angledIntoRail = hardCrashIntoWall;
            state.steeringAway = steeringAway;

            if (!state.railImpactActive && hardCrashIntoWall && !steeringAway) {
              state.railImpactActive = true;
              state.railHitCooldown = 0.25;
              const impactSeverity = THREE.MathUtils.clamp(
                0.5 + Math.abs(state.headingYaw) * 1.2 + (Math.abs(state.speed) / Math.max(0.05, manualMaxSpeed)) * 0.4,
                0.4,
                1.0
              );
              state.speed *= 0.46;
              state.hopVel = Math.max(state.hopVel, 0.01);
              if (onRailImpactCallback) onRailImpactCallback(impactSeverity);
            }

            if (hardCrashIntoWall && !steeringAway) {
              state.headingYaw = -signLat * THREE.MathUtils.clamp(Math.abs(state.headingYaw), 0.14, 0.22);
              state.speed = Math.max(0.0, state.speed - 0.55 * clampedDt);
              state.curbRumble = 1.0;
            } else if (steeringAway) {
              state.railImpactActive = false;
              state.headingYaw = signLat * 0.13;
              state.lateralOffset = branchCenter + signLat * (railLimit - 0.0007);
              state.speed = Math.max(state.speed, 0.085 * state.topSpeedMultiplier);
            }
          }
        }
      }
    }

    // Advance arc-length along periodic spline
    const prevS = state.s;
    const forwardProjection = isAiCruise ? 1.0 : Math.cos(state.headingYaw);
    const ds = (state.speed * forwardProjection * clampedDt) / apexFactor;
    state.s = (((state.s + ds) % totalLength) + totalLength) % totalLength;

    // Checkpoint tracking, Wrong-way, Stuck, and Validated 3-Lap Progression
    if (state.autopilot) {
      state.raceClockActive = false;
      state.currentLapTime = 0.0;
      state.totalRaceTime = 0.0;
      state.lapCount = 1;
      state.isWrongWay = false;
      state.isStuck = false;
    } else if (!state.victoryCruise && !state.raceFinished) {
      if (state.currentLapTime > 0 && state.totalRaceTime < state.currentLapTime) {
        state.totalRaceTime = state.currentLapTime;
      }
      if (!state.countdownLocked && Math.abs(state.speed) > 0.005) {
        state.raceClockActive = true;
      }
      if (!state.countdownLocked && state.raceClockActive) {
        state.currentLapTime += clampedDt;
        state.totalRaceTime += clampedDt;
      }

      const cpStatus = checkpointTracker.update(clampedDt, state.s, {
        speed: state.speed,
        throttle,
        headingDotTangent: Math.cos(state.headingYaw),
        airborne: state.airborne,
        countdownLocked: state.countdownLocked,
      });
      state.isWrongWay = cpStatus.isWrongWay;
      state.isStuck = cpStatus.isStuck;
      state.nextCheckpointIndex = cpStatus.nextCheckpointIndex;
      state.totalCheckpoints = cpStatus.totalCheckpoints;

      if (cpStatus.passedCheckpoint && onCheckpointCallback) {
        onCheckpointCallback(cpStatus.passedCheckpoint, state);
      }

      if (state.speed > 0 && state.currentLapTime > 2.5 && cpStatus.canFinishLap) {
        const distBefore = (((startFinishArc - prevS) % totalLength) + totalLength) % totalLength;
        if (distBefore > 0 && distBefore <= Math.max(ds * 1.7, 0.02)) {
          state.lastLapTime = state.currentLapTime;
          if (state.bestLapTime === null || state.lastLapTime < state.bestLapTime) {
            state.bestLapTime = state.lastLapTime;
          }
          state.lapTimes.push(state.lastLapTime);
          state.currentLapTime = 0.0;
          checkpointTracker.onLapCompleted();
          state.nextCheckpointIndex = 0;

          if (state.lapCount < maxLaps) {
            const completedLap = state.lapCount;
            state.lapCount += 1;
            if (onLapCompleteCallback) {
              onLapCompleteCallback(state.lastLapTime, state.bestLapTime, completedLap, state.totalRaceTime, false);
            }
          } else {
            state.finishTotalTime = state.totalRaceTime;
            state.raceFinished = true;
            state.raceClockActive = false;
            state.victoryCruise = false;
            state.boostActive = 0.0;
            if (onLapCompleteCallback) {
              onLapCompleteCallback(state.lastLapTime, state.bestLapTime, maxLaps, state.finishTotalTime, true);
            }
            if (onRaceFinishCallback) {
              onRaceFinishCallback(state.finishTotalTime, state.lapTimes.slice(), state.bestLapTime);
            }
          }
        }
      }
    }

    // Beach Buggy Airborne Stunt Physics: Jump launch, flips, barrel rolls, landing quality
    const jumpLaunch = THREE.MathUtils.clamp(frame.jumpLaunch || 0, 0.0, 1.0);
    const launchEligible =
      !state.airborne &&
      state.jumpCooldown <= 0.0 &&
      Math.abs(state.speed) > 0.065 &&
      (jumpLaunch > 0.08 || state.manualJumpRequested);

    if (launchEligible) {
      const baseLaunch = (0.022 + 0.019 * THREE.MathUtils.clamp(Math.abs(state.speed) / 0.2, 0, 1)) * vehJumpMult;
      const launchStrength = jumpLaunch > 0.08 ? 0.78 + 0.95 * jumpLaunch : 0.72;
      state.hopVel = Math.max(state.hopVel, baseLaunch * launchStrength);
      state.airborne = true;
      state.jumpCount += 1;
      state.airTime = 0.0;
      state.airPitch = 0.0;
      state.airRoll = 0.0;
      state.airYaw = 0.0;
      state.flipsCompleted = 0;
      state.rollsCompleted = 0;
      state.spinsCompleted = 0;
      state.manualJumpRequested = false;
      state.jumpCooldown = 0.16;
      if (jumpLaunch > 0.08) {
        awardStunt('BIG AIR', Math.round(120 + 220 * jumpLaunch));
      }
      if (onJumpCallback) onJumpCallback(jumpLaunch);
    } else {
      state.manualJumpRequested = false;
    }

    state.jumpCooldown = Math.max(0.0, state.jumpCooldown - clampedDt);

    if (state.airborne || state.hopHeight > 0 || state.hopVel !== 0) {
      state.airborne = true;
      state.airTime += clampedDt;
      state.hopHeight += state.hopVel * clampedDt;
      state.hopVel -= 0.112 * clampedDt;

      // In-air player stunt inputs: W/S pitch flip, A/D barrel roll (or spin if braking)
      if (!isAiCruise && !state.raceFinished && state.hopHeight > 0.0012) {
        const rotRate = 7.4 * vehAirControl;
        if (keys.forward && !keys.backward) {
          state.airPitch -= rotRate * clampedDt;
        } else if (keys.backward && !keys.forward) {
          state.airPitch += rotRate * clampedDt;
        } else {
          // Gently upright pitch if no flip input held
          const modPitch = Math.atan2(Math.sin(state.airPitch), Math.cos(state.airPitch));
          state.airPitch -= modPitch * 2.2 * clampedDt;
        }

        if (keys.left && !keys.right) {
          state.airRoll += rotRate * 1.05 * clampedDt;
        } else if (keys.right && !keys.left) {
          state.airRoll -= rotRate * 1.05 * clampedDt;
        } else {
          const modRoll = Math.atan2(Math.sin(state.airRoll), Math.cos(state.airRoll));
          state.airRoll -= modRoll * 2.6 * clampedDt;
        }

        // Track full 360° flips and barrel rolls
        const nextFlips = Math.floor(Math.abs(state.airPitch) / (Math.PI * 1.8));
        if (nextFlips > state.flipsCompleted) {
          state.flipsCompleted = nextFlips;
          awardStunt(state.airPitch < 0 ? 'FRONT FLIP' : 'BACK FLIP', 350);
        }
        const nextRolls = Math.floor(Math.abs(state.airRoll) / (Math.PI * 1.8));
        if (nextRolls > state.rollsCompleted) {
          state.rollsCompleted = nextRolls;
          awardStunt('BARREL ROLL', 350);
        }
      }

      if (state.hopHeight <= 0.0 && state.hopVel <= 0.0) {
        const landingImpulse = Math.abs(state.hopVel);
        const residPitch = Math.abs(Math.atan2(Math.sin(state.airPitch), Math.cos(state.airPitch)));
        const residRoll = Math.abs(Math.atan2(Math.sin(state.airRoll), Math.cos(state.airRoll)));
        const offLevel = Math.max(residPitch, residRoll);
        const crashLanding = offLevel > 1.05 && state.airTime > 0.35;

        state.hopHeight = 0.0;
        state.hopVel = 0.0;
        state.airborne = false;
        state.lastLandingImpulse = landingImpulse;
        state.airPitch = 0.0;
        state.airRoll = 0.0;
        state.airYaw = 0.0;
        state.jumpCooldown = 0.18;

        if (crashLanding) {
          state.speed *= 0.52;
          state.stuntCombo = 1;
          state.stuntComboTimer = 0;
          state.lastStuntEvent = { label: 'CRASH LANDING', points: 0, combo: 1, timestamp: Date.now() };
          if (onLandCallback) onLandCallback(false, landingImpulse);
        } else {
          state.speed *= THREE.MathUtils.clamp(1.0 - landingImpulse * 2.8, 0.84, 0.99);
          if (state.airTime > 0.42 || state.flipsCompleted > 0 || state.rollsCompleted > 0) {
            awardStunt('CLEAN LANDING', Math.round(120 + Math.min(480, state.airTime * 380)));
            state.boostActive = Math.max(state.boostActive, 0.35);
          }
          if (onLandCallback) onLandCallback(true, landingImpulse);
        }
      }
    } else {
      state.airborne = false;
      state.airTime = 0.0;
      state.lastLandingImpulse = 0.0;
      state.airPitch = 0.0;
      state.airRoll = 0.0;
      state.airYaw = 0.0;
    }

    syncPoseFromSpline();
    return state;
  }

  function dispose() {
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    }
  }

  return {
    world,
    state,
    keys,
    totalLength,
    startFinishArc,
    checkpointTracker,
    stepPhysics,
    sampleTrackAtArcLength,
    teleportToSector,
    recoverToCheckpoint,
    resetToStart,
    setAutopilot,
    setPaused: (val) => { state.paused = Boolean(val); },
    setVehicleProfile: (profile) => { vehicleProfile = profile || vehicleProfile; },
    setSteeringSensitivity: (val) => { steeringSensitivity = THREE.MathUtils.clamp(Number(val) || 1.0, 0.5, 1.8); },
    setTouchKey,
    clearTouchKeys,
    triggerManualBoost,
    awardStunt,
    applyHazardHit,
    applyKartBumper,
    notifyLightsOut,
    requestJump: () => { state.manualJumpRequested = true; },
    dispose,
    onLapComplete: (cb) => { onLapCompleteCallback = cb; },
    onModeChange: (cb) => { onModeChangeCallback = cb; },
    onRaceFinish: (cb) => { onRaceFinishCallback = cb; },
    onRailImpact: (cb) => { onRailImpactCallback = cb; },
    onBoost: (cb) => { onBoostCallback = cb; },
    onJump: (cb) => { onJumpCallback = cb; },
    onLand: (cb) => { onLandCallback = cb; },
    onStunt: (cb) => { onStuntCallback = cb; },
    onCheckpoint: (cb) => { onCheckpointCallback = cb; },
    onShortcut: (cb) => { onShortcutCallback = cb; },
    onHazard: (cb) => { onHazardCallback = cb; },
  };
}
