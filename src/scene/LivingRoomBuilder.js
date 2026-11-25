import * as THREE from 'three';

/**
 * Builds the Cozy Living Room Coffee Table Environment:
 * - Mid-Century Modern Walnut Coffee Table with lower slatted magazine shelf and splayed brass-tipped legs.
 * - Tabletop props: Modern TV Remote Control, Gaming Console Controller, glossy design magazines,
 *   amber glass scented candle, artisan ceramic mug on coaster, and potted succulent.
 * - Ambient living room background: plush sectional sofa, Scandinavian geometric area rug,
 *   and an arched brass floor lamp with warm diffused glow.
 */
export function buildLivingRoomEnvironment() {
  const livingRoomGroup = new THREE.Group();
  livingRoomGroup.name = 'LivingRoomEnvironmentGroup';
  livingRoomGroup.visible = false; // Starts in Office mode, toggled on via Location Switcher

  // 1. Procedural PBR Materials for Living Room
  const walnutWoodMat = new THREE.MeshStandardMaterial({
    name: 'Mat_LivingRoomWalnut',
    color: 0x4a2e1b,
    roughness: 0.42,
    metalness: 0.04,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    name: 'Mat_LivingRoomBrass',
    color: 0xd4af37,
    roughness: 0.25,
    metalness: 0.88,
  });

  const remoteBlackMat = new THREE.MeshStandardMaterial({
    name: 'Mat_TVRemoteBody',
    color: 0x141619,
    roughness: 0.48,
    metalness: 0.08,
  });

  const remoteRubberMat = new THREE.MeshStandardMaterial({
    name: 'Mat_TVRemoteRubber',
    color: 0x22252c,
    roughness: 0.85,
    metalness: 0.02,
  });

  const gameControllerWhiteMat = new THREE.MeshStandardMaterial({
    name: 'Mat_ControllerShell',
    color: 0xf4f6f9,
    roughness: 0.28,
    metalness: 0.05,
  });

  const gameControllerDarkMat = new THREE.MeshStandardMaterial({
    name: 'Mat_ControllerGrip',
    color: 0x181a1f,
    roughness: 0.72,
    metalness: 0.04,
  });

  const sofaBoucleMat = new THREE.MeshStandardMaterial({
    name: 'Mat_LivingRoomSofa',
    color: 0xe6dfd3,
    roughness: 0.92,
    metalness: 0.0,
  });

  const pillowOliveMat = new THREE.MeshStandardMaterial({
    name: 'Mat_SofaPillowOlive',
    color: 0x5a6344,
    roughness: 0.88,
    metalness: 0.0,
  });

  const rugWovenMat = new THREE.MeshStandardMaterial({
    name: 'Mat_LivingRoomRug',
    color: 0xded8ce,
    roughness: 0.96,
    metalness: 0.0,
  });

  const amberGlassMat = new THREE.MeshPhysicalMaterial({
    name: 'Mat_CandleAmberGlass',
    color: 0xb45309,
    roughness: 0.12,
    metalness: 0.10,
    transmission: 0.85,
    transparent: true,
    opacity: 0.90,
    ior: 1.52,
  });

  const soyWaxMat = new THREE.MeshStandardMaterial({
    name: 'Mat_SoyWax',
    color: 0xfffcf0,
    roughness: 0.65,
    metalness: 0.02,
  });

  const magazineGlossyMat = new THREE.MeshStandardMaterial({
    name: 'Mat_MagazineGlossy',
    color: 0xf9fafb,
    roughness: 0.22,
    metalness: 0.08,
  });

  // -------------------------------------------------------------------------
  // 2. MID-CENTURY WALNUT COFFEE TABLE (1100 x 600 x 28 mm, Top Y=0)
  // -------------------------------------------------------------------------
  const tableGroup = new THREE.Group();
  tableGroup.name = 'MidCenturyCoffeeTable';

  // Smooth bullnose chamfered walnut tabletop
  const topGeo = new THREE.BoxGeometry(1.10, 0.028, 0.60);
  const topMesh = new THREE.Mesh(topGeo, walnutWoodMat);
  topMesh.position.set(0.0, -0.014, 0.0);
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  tableGroup.add(topMesh);

  // Lower slatted wooden shelf (for magazines and remotes)
  const lowerShelfGroup = new THREE.Group();
  lowerShelfGroup.position.set(0.0, -0.160, 0.0);

  const numSlats = 13;
  const slatSpanZ = 0.44;
  for (let i = 0; i < numSlats; i++) {
    const zOffset = (i / (numSlats - 1) - 0.5) * slatSpanZ;
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.012, 0.018),
      walnutWoodMat
    );
    slat.position.set(0.0, 0.0, zOffset);
    slat.castShadow = true;
    slat.receiveShadow = true;
    lowerShelfGroup.add(slat);
  }

  // Brass side support rails for the lower shelf
  for (const sx of [-0.44, 0.44]) {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.48, 12),
      brassMat
    );
    rail.rotateX(Math.PI / 2);
    rail.position.set(sx, 0.0, 0.0);
    lowerShelfGroup.add(rail);
  }
  tableGroup.add(lowerShelfGroup);

  // 4 Splayed Tapered Mid-Century Legs with Brass Ferrules
  const legPositions = [
    [-0.46, -0.028, -0.22, 0.12, -0.10],
    [0.46, -0.028, -0.22, -0.12, -0.10],
    [-0.46, -0.028, 0.22, 0.12, 0.10],
    [0.46, -0.028, 0.22, -0.12, 0.10],
  ];

  const legLen = 0.42;
  for (const [lx, ly, lz, rotZ, rotX] of legPositions) {
    const legPillar = new THREE.Group();
    legPillar.position.set(lx, ly, lz);
    legPillar.rotation.set(rotX, 0, rotZ);

    // Walnut tapered leg
    const woodLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.011, legLen * 0.82, 16),
      walnutWoodMat
    );
    woodLeg.position.y = -legLen * 0.41;
    woodLeg.castShadow = true;
    legPillar.add(woodLeg);

    // Brass ferrule bottom cap
    const brassCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.009, legLen * 0.18, 16),
      brassMat
    );
    brassCap.position.y = -legLen * 0.82 - legLen * 0.09;
    legPillar.add(brassCap);

    tableGroup.add(legPillar);
  }
  livingRoomGroup.add(tableGroup);

  // -------------------------------------------------------------------------
  // 3. MODERN TV REMOTE CONTROL (155 x 42 x 12 mm, sitting on tabletop)
  // -------------------------------------------------------------------------
  const remoteGroup = new THREE.Group();
  remoteGroup.name = 'TVRemoteControl';
  remoteGroup.position.set(0.185, 0.006, 0.115);
  remoteGroup.rotation.y = -0.25;

  // Ergonomic beveled remote body
  const remoteBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.012, 0.155),
    remoteBlackMat
  );
  remoteBody.castShadow = true;
  remoteGroup.add(remoteBody);

  // Power Button (Crimson)
  const powerBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.1 })
  );
  powerBtn.position.set(-0.012, 0.0065, -0.062);
  remoteGroup.add(powerBtn);

  // Directional Navigation Ring (D-Pad)
  const dpadRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.011, 0.0025, 8, 20),
    remoteRubberMat
  );
  dpadRing.rotateX(Math.PI / 2);
  dpadRing.position.set(0.0, 0.0065, -0.032);
  remoteGroup.add(dpadRing);

  // Center Select Button
  const centerBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.002, 16),
    remoteRubberMat
  );
  centerBtn.position.set(0.0, 0.0065, -0.032);
  remoteGroup.add(centerBtn);

  // Volume & Channel Rockers
  for (const sx of [-0.012, 0.012]) {
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.0025, 0.020),
      brassMat
    );
    rocker.position.set(sx, 0.0065, 0.005);
    remoteGroup.add(rocker);
  }

  // Streaming App Shortcut Buttons (Netflix red, Prime cyan, Disney blue)
  const appColors = [0xe50914, 0x00a8e1, 0x113ccf, 0xff0000];
  for (let i = 0; i < 4; i++) {
    const appBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.0018, 0.009),
      new THREE.MeshStandardMaterial({ color: appColors[i], roughness: 0.32, metalness: 0.08 })
    );
    const colX = (i % 2 === 0 ? -1 : 1) * 0.010;
    const rowZ = 0.038 + Math.floor(i / 2) * 0.014;
    appBtn.position.set(colX, 0.0065, rowZ);
    remoteGroup.add(appBtn);
  }
  livingRoomGroup.add(remoteGroup);

  // -------------------------------------------------------------------------
  // 4. CONSOLE GAMING GAMEPAD / CONTROLLER (145 x 100 x 45 mm)
  // -------------------------------------------------------------------------
  const gamepadGroup = new THREE.Group();
  gamepadGroup.name = 'ConsoleGameController';
  gamepadGroup.position.set(-0.165, 0.018, 0.085);
  gamepadGroup.rotation.y = 0.32;

  // Main contoured chassis
  const padChassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.125, 0.032, 0.085),
    gameControllerWhiteMat
  );
  padChassis.castShadow = true;
  gamepadGroup.add(padChassis);

  // Ergonomic left & right curved palm grips
  for (const sx of [-0.065, 0.065]) {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.024, 0.085, 16),
      gameControllerDarkMat
    );
    grip.rotateX(0.28);
    grip.position.set(sx, -0.008, 0.022);
    grip.castShadow = true;
    gamepadGroup.add(grip);
  }

  // Dual Analog Thumbsticks
  for (const [tx, tz] of [[-0.032, 0.015], [0.022, 0.022]]) {
    const stickStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.010, 12),
      brassMat
    );
    stickStem.position.set(tx, 0.020, tz);
    gamepadGroup.add(stickStem);

    const thumbCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.009, 0.004, 16),
      gameControllerDarkMat
    );
    thumbCap.position.set(tx, 0.025, tz);
    gamepadGroup.add(thumbCap);
  }

  // Cross D-Pad
  const dpadHoriz = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.003, 0.006),
    gameControllerDarkMat
  );
  dpadHoriz.position.set(-0.032, 0.018, -0.012);
  gamepadGroup.add(dpadHoriz);

  const dpadVert = new THREE.Mesh(
    new THREE.BoxGeometry(0.006, 0.003, 0.018),
    gameControllerDarkMat
  );
  dpadVert.position.set(-0.032, 0.018, -0.012);
  gamepadGroup.add(dpadVert);

  // Glowing Cyan Center Guide Button & LED Light Strip
  const guideBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.002, 16),
    new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: new THREE.Color(0x00e5ff),
      emissiveIntensity: 0.85,
      roughness: 0.15,
      metalness: 0.2,
    })
  );
  guideBtn.position.set(0.0, 0.018, -0.018);
  gamepadGroup.add(guideBtn);
  livingRoomGroup.add(gamepadGroup);

  // -------------------------------------------------------------------------
  // 5. STACK OF GLOSSY DESIGN MAGAZINES ("ARCHITECTURAL DIGEST", "DWELL")
  // -------------------------------------------------------------------------
  const magStackGroup = new THREE.Group();
  magStackGroup.name = 'MagazineStack';
  magStackGroup.position.set(-0.320, 0.006, -0.080);
  magStackGroup.rotation.y = -0.18;

  // Bottom Magazine
  const mag1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.220, 0.008, 0.280),
    magazineGlossyMat
  );
  mag1.castShadow = true;
  magStackGroup.add(mag1);

  // Top Magazine fanned slightly
  const mag2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.215, 0.008, 0.275),
    magazineGlossyMat
  );
  mag2.position.set(0.012, 0.008, -0.010);
  mag2.rotation.y = 0.12;
  mag2.castShadow = true;
  magStackGroup.add(mag2);
  livingRoomGroup.add(magStackGroup);

  // -------------------------------------------------------------------------
  // 6. APOTHECARY AMBER GLASS SCENTED CANDLE
  // -------------------------------------------------------------------------
  const candleGroup = new THREE.Group();
  candleGroup.name = 'AmberGlassCandle';
  candleGroup.position.set(0.320, 0.024, -0.065);

  const jarMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.030, 0.048, 20),
    amberGlassMat
  );
  jarMesh.castShadow = true;
  candleGroup.add(jarMesh);

  const waxMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.029, 0.029, 0.038, 18),
    soyWaxMat
  );
  waxMesh.position.y = -0.004;
  candleGroup.add(waxMesh);

  // Flickering amber flame light
  const flameLight = new THREE.PointLight(0xffaa44, 0.65, 0.35, 2.0);
  flameLight.position.set(0.0, 0.024, 0.0);
  candleGroup.add(flameLight);
  livingRoomGroup.add(candleGroup);

  // -------------------------------------------------------------------------
  // 7. BACKGROUND LIVING ROOM SURROUNDINGS (Sofa, Floor Lamp, Woven Rug)
  // -------------------------------------------------------------------------
  // Scandinavian geometric woven rug on the floor under the coffee table
  const rugMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.90, 0.006, 1.40),
    rugWovenMat
  );
  rugMesh.position.set(0.0, -0.718, 0.0);
  rugMesh.receiveShadow = true;
  livingRoomGroup.add(rugMesh);

  // Deep plush sectional sofa behind the table
  const sofaGroup = new THREE.Group();
  sofaGroup.name = 'PlushSectionalSofa';
  sofaGroup.position.set(0.0, -0.32, -0.78);

  // Main seat base
  const sofaBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.10, 0.38, 0.85),
    sofaBoucleMat
  );
  sofaBase.castShadow = true;
  sofaBase.receiveShadow = true;
  sofaGroup.add(sofaBase);

  // Backrest
  const backrest = new THREE.Mesh(
    new THREE.BoxGeometry(2.10, 0.44, 0.22),
    sofaBoucleMat
  );
  backrest.position.set(0.0, 0.36, -0.30);
  backrest.castShadow = true;
  sofaGroup.add(backrest);

  // Accent Olive Cushion
  const cushion = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.28, 0.12),
    pillowOliveMat
  );
  cushion.position.set(-0.45, 0.30, -0.16);
  cushion.rotation.set(-0.25, 0.35, 0.12);
  sofaGroup.add(cushion);
  livingRoomGroup.add(sofaGroup);

  // Arched brass floor lamp casting warm ambient living room light
  const lampGroup = new THREE.Group();
  lampGroup.name = 'ArchedBrassFloorLamp';
  lampGroup.position.set(0.85, -0.72, -0.45);

  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.024, 24),
    brassMat
  );
  lampGroup.add(lampBase);

  const lampStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 1.35, 16),
    brassMat
  );
  lampStem.position.set(0.0, 0.68, 0.0);
  lampGroup.add(lampStem);

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.22, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfff6e6,
      roughness: 0.75,
      emissive: new THREE.Color(0xffe2aa),
      emissiveIntensity: 0.55,
    })
  );
  lampShade.position.set(-0.15, 1.35, 0.0);
  lampGroup.add(lampShade);

  const livingRoomAmbientLight = new THREE.PointLight(0xffd59e, 1.15, 2.8, 1.8);
  livingRoomAmbientLight.position.set(-0.15, 1.30, 0.0);
  lampGroup.add(livingRoomAmbientLight);
  livingRoomGroup.add(lampGroup);

  return {
    livingRoomGroup,
    tableGroup,
    remoteGroup,
    gamepadGroup,
    magStackGroup,
    candleGroup,
    flameLight,
    livingRoomAmbientLight,
    setVisible: (visible) => {
      livingRoomGroup.visible = Boolean(visible);
    },
  };
}
