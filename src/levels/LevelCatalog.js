import * as THREE from 'three';
import { LEVEL_DEFINITIONS, LEVEL_MAP } from './LevelDefinitions.js';
import { normalizeSurfaceId } from '../physics/SurfacePhysics.js';

export function getAllLevels() {
  return LEVEL_DEFINITIONS.slice().sort((a, b) => a.order - b.order);
}

export function getLevelDefinition(levelId) {
  return LEVEL_MAP[levelId] || LEVEL_MAP.desk;
}

export function getNextLevel(levelId) {
  const curr = getLevelDefinition(levelId);
  return LEVEL_DEFINITIONS.find((l) => l.order === curr.order + 1) || null;
}

function findBoostMatch(lapP, boostPadsLapP = []) {
  for (const padP of boostPadsLapP) {
    const d = Math.abs(((lapP - padP + 1.5) % 1.0) - 0.5);
    if (d < 0.013) return 1;
  }
  return 0;
}

/**
 * Enriches or synthesizes a full 720-sample spline dataset + manifest for any of the 5 levels.
 * KeepsDesk spline geometry exact while adding surface/jump/boost/lapProgress metadata.
 */
export function buildLevelSplineAndManifest(levelId, baseDeskSplineData, baseDeskManifest) {
  const def = getLevelDefinition(levelId);

  if (def.splineType === 'desk_json') {
    const N = baseDeskSplineData.samples.length;
    // Start/finish on Desk is index 646 (Sector 6 G915 viaduct)
    let startFinishIdx = Math.min(646, N - 1);
    let minD2 = Infinity;
    for (let i = 0; i < N; i++) {
      const s = baseDeskSplineData.samples[i];
      if (s.sector === 6) {
        const dx = s.position[0] - 0.0183;
        const dz = s.position[2] - 0.255;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD2) {
          minD2 = d2;
          startFinishIdx = i;
        }
      }
    }
    const startArc = baseDeskSplineData.samples[startFinishIdx].arc_length_m;
    const totalLen = baseDeskSplineData.total_length_m || 3.6074;

    const samples = baseDeskSplineData.samples.map((s, idx) => {
      const lapS = ((s.arc_length_m - startArc) % totalLen + totalLen) % totalLen;
      const lapP = lapS / totalLen;
      const surface = normalizeSurfaceId(def.surfaceByLapP(lapP));
      const jumpLaunch = def.jumpByLapP(lapP);
      const boostPad = findBoostMatch(lapP, def.boostPadsLapP);
      return {
        ...s,
        lap_progress: lapP,
        surface,
        jump_zone: jumpLaunch > 0 ? 1 : 0,
        jump_launch: jumpLaunch,
        boost_pad: boostPad,
        t: idx / N,
      };
    });

    const manifest = {
      ...baseDeskManifest,
      level_id: def.id,
      world_key: def.id,
      world_title: def.name,
      world_bounds_m: def.worldBounds,
    };

    const splineData = {
      ...baseDeskSplineData,
      level_id: def.id,
      start_finish_idx: startFinishIdx,
      samples,
    };

    return { levelDef: def, splineData, manifest };
  }

  // Indoor Catmull-Rom closed circuit generation (Bedroom, Living Room, Kitchen, Whole House)
  const pts = def.controlPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.35);
  const N = 720;
  const rawPts = [];
  for (let i = 0; i < N; i++) {
    rawPts.push(curve.getPointAt(i / N));
  }

  let totalLength = 0;
  const arcLengths = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    arcLengths[i] = totalLength;
    const pCurr = rawPts[i];
    const pNext = rawPts[(i + 1) % N];
    totalLength += pCurr.distanceTo(pNext);
  }

  const samples = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const prev = rawPts[(i - 1 + N) % N];
    const curr = rawPts[i];
    const next = rawPts[(i + 1) % N];
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const t2 = new THREE.Vector3().subVectors(rawPts[(i + 6) % N], curr).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    const turn = tangent.clone().cross(t2).y;
    const bankRad = THREE.MathUtils.clamp(turn * 1.4, -0.34, 0.34);
    const bankDeg = THREE.MathUtils.radToDeg(bankRad);
    const normal = up.clone().applyAxisAngle(tangent, -bankRad).normalize();
    right.crossVectors(tangent, normal).normalize();

    const lapP = arcLengths[i] / totalLength;
    const sector = Math.min(6, Math.max(1, Math.floor(lapP * 6) + 1));
    const surface = normalizeSurfaceId(def.surfaceByLapP(lapP));
    const jumpLaunch = def.jumpByLapP(lapP);
    const boostPad = findBoostMatch(lapP, def.boostPadsLapP);

    samples.push({
      index: i,
      t: i / N,
      lap_progress: lapP,
      sector,
      position: [curr.x, curr.y, curr.z],
      tangent: [tangent.x, tangent.y, tangent.z],
      right: [right.x, right.y, right.z],
      normal: [normal.x, normal.y, normal.z],
      bank_deg: Number(bankDeg.toFixed(2)),
      arc_length_m: Number(arcLengths[i].toFixed(5)),
      surface,
      jump_zone: jumpLaunch > 0 ? 1 : 0,
      jump_launch: jumpLaunch,
      boost_pad: boostPad,
    });
  }

  const manifest = {
    level_id: def.id,
    world_key: def.id,
    world_title: def.name,
    scale_system: {
      unit: 'meters',
      track_width_m: def.trackWidth || 0.025,
      curb_width_m: 0.0025,
    },
    world_bounds_m: def.worldBounds,
    start_finish_xyz: def.controlPoints[0],
    desk_objects: [],
  };

  const splineData = {
    level_id: def.id,
    total_length_m: Number(totalLength.toFixed(5)),
    start_finish_idx: 0,
    samples,
  };

  return { levelDef: def, splineData, manifest };
}
