import * as THREE from 'three';

/**
 * TrackInteractivesBuilder
 * Builds interactive 3D gameplay elements for ALL 5 levels (including Desk & Indoor):
 * - Ordered Checkpoint Gates (highlight next target gate)
 * - Boost Chevron Pads aligned to boostPadsLapP
 * - Jump Ramps aligned to spline jump_launch zones
 * - Alternate Shortcut Path Ribbons & Entry Markers
 * - Spinning Collectible Coins & Toy Stars
 * - Interactive Track Hazards (static bumpers, rolling props, Lap-3 escalation hazards)
 */
export function buildTrackInteractives(splineData, levelDef, physicsCtrl) {
  const root = new THREE.Group();
  root.name = `TrackInteractives_${levelDef.id}`;

  const totalLen = splineData.total_length_m || physicsCtrl?.totalLength || 3.6;
  const startFinishArc = physicsCtrl?.startFinishArc || 0;
  const _out = {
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

  function sampleByLapP(lapP) {
    const p = ((lapP % 1.0) + 1.0) % 1.0;
    const arc = (startFinishArc + p * totalLen) % totalLen;
    if (physicsCtrl?.sampleTrackAtArcLength) {
      physicsCtrl.sampleTrackAtArcLength(arc, _out);
      return {
        arc,
        position: _out.position.clone(),
        tangent: _out.tangent.clone(),
        right: _out.right.clone(),
        normal: _out.normal.clone(),
      };
    }
    const idx = Math.min(splineData.samples.length - 1, Math.floor(p * splineData.samples.length));
    const s = splineData.samples[idx];
    return {
      arc,
      position: new THREE.Vector3(...s.position),
      tangent: new THREE.Vector3(...s.tangent).normalize(),
      right: new THREE.Vector3(...s.right).normalize(),
      normal: new THREE.Vector3(...s.normal).normalize(),
    };
  }

  function orientToFrame(obj, tangent, normal) {
    const left = new THREE.Vector3().crossVectors(normal, tangent).normalize();
    const m = new THREE.Matrix4().makeBasis(left, normal, tangent);
    obj.quaternion.setFromRotationMatrix(m);
  }

  // 1. Boost Chevron Pads
  const boostPadMeshes = [];
  const boostPadMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.15,
    toneMapped: false,
  });
  for (const padLapP of levelDef.boostPadsLapP || []) {
    const f = sampleByLapP(padLapP);
    const padGroup = new THREE.Group();
    padGroup.position.copy(f.position).addScaledVector(f.normal, 0.0012);
    orientToFrame(padGroup, f.tangent, f.normal);

    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.0005, 0.016), boostPadMat);
    padGroup.add(basePlate);
    for (let c = -1; c <= 1; c++) {
      const chev = new THREE.Mesh(
        new THREE.ConeGeometry(0.0042, 0.0045, 3),
        new THREE.MeshBasicMaterial({ color: 0xe0f7ff, toneMapped: false })
      );
      chev.rotation.x = Math.PI / 2;
      chev.scale.set(1.2, 0.35, 1.0);
      chev.position.set(0, 0.0007, c * 0.0046);
      padGroup.add(chev);
    }
    root.add(padGroup);
    boostPadMeshes.push(padGroup);
  }

  // 2. Checkpoint Gates (numbered glowing arches showing next gate cleanly)
  const checkpointGates = [];
  const cpList = levelDef.checkpointsLapP || [];
  cpList.forEach((cpLapP, idx) => {
    const f = sampleByLapP(cpLapP);
    const gate = new THREE.Group();
    gate.position.copy(f.position);
    orientToFrame(gate, f.tangent, f.normal);

    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.5,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: idx === 0 ? 1.5 : 0.35,
      roughness: 0.2,
      toneMapped: false,
    });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.022, 0.0022), pillarMat);
      post.position.set(side * 0.013, 0.011, 0);
      gate.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.0026, 0.0024), beaconMat);
    bar.position.set(0, 0.022, 0);
    gate.add(bar);

    root.add(gate);
    checkpointGates.push({ gate, barMat: beaconMat, index: idx });
  });

  // 3. Shortcut Path Ribbons & Entry Beacons
  for (const sc of levelDef.shortcuts || []) {
    const pts = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const lp = THREE.MathUtils.lerp(sc.entryLapP, sc.exitLapP, u);
      const f = sampleByLapP(lp);
      const lat = sc.lateralOffsetDelta * Math.sin(u * Math.PI);
      const pt = f.position.clone().addScaledVector(f.right, lat).addScaledVector(f.normal, 0.0011);
      pts.push(pt);
    }
    const curve = new THREE.CatmullRomCurve3(pts, false);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.0055, 6, false),
      new THREE.MeshStandardMaterial({
        color: sc.colorHex || 0x22d3ee,
        roughness: 0.38,
        metalness: 0.15,
        transparent: true,
        opacity: 0.85,
      })
    );
    tube.scale.y = 0.22;
    root.add(tube);

    // Entry sign arrow
    const entryF = sampleByLapP(sc.entryLapP);
    const entryBeacon = new THREE.Mesh(
      new THREE.ConeGeometry(0.0036, 0.009, 4),
      new THREE.MeshStandardMaterial({
        color: sc.colorHex || 0x22d3ee,
        emissive: sc.colorHex || 0x22d3ee,
        emissiveIntensity: 1.2,
        toneMapped: false,
      })
    );
    entryBeacon.position
      .copy(entryF.position)
      .addScaledVector(entryF.right, sc.entrySide * 0.015)
      .addScaledVector(entryF.normal, 0.011);
    entryBeacon.rotation.z = sc.entrySide * -Math.PI * 0.35;
    root.add(entryBeacon);
  }

  // 4. Collectible Coins & Stars
  const collectibles = [];
  const coinGeo = new THREE.CylinderGeometry(0.0034, 0.0034, 0.0012, 14);
  coinGeo.rotateX(Math.PI / 2);
  const starGeo = new THREE.OctahedronGeometry(0.0042, 0);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.85,
    metalness: 0.78,
    roughness: 0.2,
  });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.0,
    metalness: 0.55,
    roughness: 0.15,
  });

  for (const cDef of levelDef.collectibleLapPs || []) {
    const f = sampleByLapP(cDef.lapP);
    const mesh = new THREE.Mesh(cDef.type === 'star' ? starGeo : coinGeo, cDef.type === 'star' ? starMat : coinMat);
    const worldPos = f.position
      .clone()
      .addScaledVector(f.right, cDef.lateral || 0)
      .addScaledVector(f.normal, cDef.height || 0.006);
    mesh.position.copy(worldPos);
    root.add(mesh);

    collectibles.push({
      id: cDef.id,
      type: cDef.type || 'coin',
      lapP: cDef.lapP,
      lateral: cDef.lateral || 0,
      height: cDef.height || 0.006,
      arc: f.arc,
      basePos: worldPos.clone(),
      mesh,
      collected: false,
    });
  }

  // 5. Track Hazards (bumper props, rolling objects, Lap-3 escalation hazards)
  const hazards = [];
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.42,
    metalness: 0.18,
  });
  const rollingMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.25,
    metalness: 0.45,
  });

  for (const hDef of levelDef.hazards || []) {
    const f = sampleByLapP(hDef.lapP);
    let mesh;
    if (hDef.type === 'rolling') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.014, 14), rollingMat);
      mesh.rotation.z = Math.PI / 2;
    } else if (hDef.type === 'prop_cluster') {
      const grp = new THREE.Group();
      for (let i = -1; i <= 1; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.007, 0.0014), hazardMat);
        b.position.set(i * 0.0028, 0.0035, 0);
        grp.add(b);
      }
      mesh = grp;
    } else {
      mesh = new THREE.Mesh(new THREE.ConeGeometry(0.0036, 0.0085, 8), hazardMat);
    }

    mesh.position
      .copy(f.position)
      .addScaledVector(f.right, hDef.lateral || 0)
      .addScaledVector(f.normal, 0.004);
    orientToFrame(mesh, f.tangent, f.normal);
    if (hDef.lap3Only) mesh.visible = false;
    root.add(mesh);

    hazards.push({
      ...hDef,
      arc: f.arc,
      baseRight: f.right.clone(),
      basePos: f.position.clone(),
      baseNormal: f.normal.clone(),
      currentLateral: hDef.lateral || 0,
      phase: Math.random() * Math.PI * 2,
      cooldown: 0,
      mesh,
    });
  }

  function resetInteractives() {
    for (const c of collectibles) {
      c.collected = false;
      c.mesh.visible = true;
    }
    for (const h of hazards) {
      h.cooldown = 0;
      h.currentLateral = h.lateral || 0;
      h.mesh.visible = !h.lap3Only;
    }
  }

  function checkCollectibles(playerState, alreadyCollectedIds = []) {
    const newlyPicked = [];
    const totalLenM = totalLen;
    for (const c of collectibles) {
      if (c.collected || alreadyCollectedIds.includes(c.id)) {
        c.collected = true;
        c.mesh.visible = false;
        continue;
      }
      const dsRaw = Math.abs(playerState.s - c.arc);
      const ds = Math.min(dsRaw, totalLenM - dsRaw);
      const dLat = Math.abs(playerState.lateralOffset - c.lateral);
      const dH = Math.abs((playerState.hopHeight || 0) + 0.003 - c.height);
      if (ds < 0.016 && dLat < 0.0105 && dH < 0.016) {
        c.collected = true;
        c.mesh.visible = false;
        newlyPicked.push(c);
      }
    }
    return newlyPicked;
  }

  function updateVisuals(dt, playerState) {
    const t = performance.now() * 0.001;

    // Spin & float collectibles
    for (const c of collectibles) {
      if (!c.collected && c.mesh.visible) {
        c.mesh.rotation.y += dt * 3.1;
        c.mesh.position.y = c.basePos.y + Math.sin(t * 3.5 + c.lapP * 12) * 0.0012;
      }
    }

    // Highlight active target checkpoint
    const nextIdx = playerState?.nextCheckpointIndex || 0;
    for (const cp of checkpointGates) {
      const isNext = cp.index === nextIdx;
      const isPassed = cp.index < nextIdx;
      cp.barMat.color.setHex(isPassed ? 0x22c55e : isNext ? 0xfacc15 : 0x38bdf8);
      cp.barMat.emissive.setHex(isPassed ? 0x22c55e : isNext ? 0xfacc15 : 0x0284c7);
      cp.barMat.emissiveIntensity = isNext ? 1.8 : isPassed ? 0.8 : 0.35;
    }

    // Pulse boost pads
    boostPadMat.emissiveIntensity = 1.15 + Math.sin(t * 7.0) * 0.45;
  }

  function updateHazards(dt, playerState, lap3Escalated, onHitCallback) {
    // Step hazards & collision check
    for (const h of hazards) {
      if (h.lap3Only) {
        h.mesh.visible = Boolean(lap3Escalated);
        if (!lap3Escalated) continue;
      }
      if (h.cooldown > 0) h.cooldown = Math.max(0, h.cooldown - dt);

      if (h.type === 'rolling') {
        h.phase += dt * (lap3Escalated ? 2.6 : 1.75);
        h.currentLateral = Math.sin(h.phase) * 0.0068;
        h.mesh.position
          .copy(h.basePos)
          .addScaledVector(h.baseRight, h.currentLateral)
          .addScaledVector(h.baseNormal, 0.0036);
        h.mesh.rotation.x += dt * 6.0;
      }

      if (h.cooldown <= 0 && !playerState.countdownLocked && !playerState.raceFinished) {
        const dsRaw = Math.abs(playerState.s - h.arc);
        const ds = Math.min(dsRaw, totalLen - dsRaw);
        const dLat = Math.abs(playerState.lateralOffset - h.currentLateral);
        const clearance = playerState.hopHeight || 0;
        if (ds < 0.011 && dLat < 0.0056 && clearance < 0.0065) {
          h.cooldown = 1.2;
          if (onHitCallback) onHitCallback(h);
        }
      }
    }
  }

  return {
    root,
    collectibles,
    hazards,
    resetInteractives,
    checkCollectibles,
    updateVisuals,
    updateHazards,
    update: updateVisuals,
    dispose: () => {
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m?.dispose?.());
        }
      });
    },
  };
}
