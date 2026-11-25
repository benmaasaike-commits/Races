import * as THREE from 'three';

/**
 * Builds the 1:87 HO Micro-Coaster Racing Go-Kart (18mm x 12mm x 8mm)
 * with 4 steerable/spinning wheels, helmeted driver, steering wheel,
 * twin turbo exhaust flames, headlights, and a 120-particle drift spark emitter.
 */
export function buildMicroKart(options = {}) {
  const isOpponent = Boolean(options.isOpponent);
  const initialProfile = options.vehicleProfile || null;

  const kartRoot = new THREE.Group();
  kartRoot.name = isOpponent ? 'OpponentKart1to87' : 'Kart1to87Root';

  // Inner suspension/drift yaw-roll body group
  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'KartChassisBody';
  kartRoot.add(chassisGroup);

  const redFairingMat = new THREE.MeshStandardMaterial({
    color: initialProfile?.visual?.primaryHex ?? 0xff2b1e,
    roughness: initialProfile?.visual?.roughness ?? 0.22,
    metalness: initialProfile?.visual?.metallic ?? 0.35,
  });

  const whiteStripeMat = new THREE.MeshStandardMaterial({
    color: initialProfile?.visual?.decalHex ?? 0xf7f9fc,
    roughness: 0.25,
    metalness: 0.1,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: initialProfile?.visual?.secondaryHex ?? 0x181b22,
    roughness: 0.42,
    metalness: 0.45,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4f0,
    roughness: 0.15,
    metalness: 0.92,
  });

  const goldRimMat = new THREE.MeshStandardMaterial({
    color: initialProfile?.visual?.rimHex ?? 0xffbb44,
    roughness: 0.25,
    metalness: 0.85,
  });

  const tireRubberMat = new THREE.MeshStandardMaterial({
    color: initialProfile?.visual?.tireHex ?? 0x121419,
    roughness: 0.82,
    metalness: 0.05,
  });

  // Soft multi-layered local contact-shadow decal directly under the kart chassis & 4 tires
  // Positioned at Y = 0.00072m (0.42mm in 0.58x world space) with polygonOffset -8 so it always
  // renders cleanly above the crowned CoasterRoadwayMesh surface without depth-buffer occlusion.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d');
  sCtx.clearRect(0, 0, 256, 256);

  // 1. Wide soft ambient-occlusion penumbra across the entire kart footprint
  sCtx.save();
  sCtx.translate(128, 128);
  sCtx.scale(0.86, 1.08);
  const penumbraGrad = sCtx.createRadialGradient(0, 0, 14, 0, 0, 112);
  penumbraGrad.addColorStop(0.0, 'rgba(2, 2, 5, 0.92)');
  penumbraGrad.addColorStop(0.48, 'rgba(3, 3, 7, 0.76)');
  penumbraGrad.addColorStop(0.76, 'rgba(5, 5, 10, 0.34)');
  penumbraGrad.addColorStop(1.0, 'rgba(6, 6, 12, 0.0)');
  sCtx.fillStyle = penumbraGrad;
  sCtx.beginPath();
  sCtx.arc(0, 0, 112, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.restore();

  // 2. Deep under-chassis floorpan, nose splitter & rear diffuser umbra core
  sCtx.save();
  sCtx.translate(128, 128);
  sCtx.scale(0.58, 0.92);
  const coreGrad = sCtx.createRadialGradient(0, 0, 10, 0, 0, 96);
  coreGrad.addColorStop(0.0, 'rgba(1, 1, 3, 0.96)');
  coreGrad.addColorStop(0.62, 'rgba(2, 2, 5, 0.88)');
  coreGrad.addColorStop(0.88, 'rgba(4, 4, 8, 0.38)');
  coreGrad.addColorStop(1.0, 'rgba(4, 4, 8, 0.0)');
  sCtx.fillStyle = coreGrad;
  sCtx.beginPath();
  sCtx.arc(0, 0, 96, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.restore();

  // 3. Four dark elliptical wheel-contact shadow blobs at (±0.32, ±0.28) in UV space
  for (const [wx, wz] of [
    [-0.28, -0.22],
    [+0.28, -0.22],
    [-0.28, +0.23],
    [+0.28, +0.23],
  ]) {
    const cx = 128 + wx * 256;
    const cy = 128 + wz * 256;
    sCtx.save();
    sCtx.translate(cx, cy);
    sCtx.scale(0.82, 1.28);
    const wGrad = sCtx.createRadialGradient(0, 0, 4, 0, 0, 34);
    wGrad.addColorStop(0.0, 'rgba(1, 1, 3, 0.95)');
    wGrad.addColorStop(0.55, 'rgba(2, 2, 5, 0.72)');
    wGrad.addColorStop(1.0, 'rgba(4, 4, 8, 0.0)');
    sCtx.fillStyle = wGrad;
    sCtx.beginPath();
    sCtx.arc(0, 0, 34, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();
  }

  const kartShadowTex = new THREE.CanvasTexture(shadowCanvas);
  const kartShadowQuad = new THREE.Mesh(
    new THREE.PlaneGeometry(0.0175, 0.0240),
    new THREE.MeshBasicMaterial({
      map: kartShadowTex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -8,
    })
  );
  kartShadowQuad.rotation.x = -Math.PI / 2;
  kartShadowQuad.position.set(0, 0.00072, -0.0002);
  kartShadowQuad.castShadow = false;
  kartShadowQuad.receiveShadow = false;
  kartRoot.add(kartShadowQuad);

  // -------------------------------------------------------------------------
  // 1. FLOOR PAN, TUBULAR FRAME, NOSE CONE & SIDE PODS (18mm long x 12mm wide)
  //    Kart local forward is +Z (aligned with spline tangent)
  // -------------------------------------------------------------------------
  const floorPan = new THREE.Mesh(
    new THREE.BoxGeometry(0.0082, 0.0009, 0.0155),
    carbonMat
  );
  floorPan.position.set(0, 0.0014, 0);
  floorPan.castShadow = false;
  chassisGroup.add(floorPan);

  // Front aerodynamic nose fairing (+Z front)
  const noseCone = new THREE.Mesh(
    new THREE.BoxGeometry(0.0086, 0.0021, 0.0044),
    redFairingMat
  );
  noseCone.position.set(0, 0.0023, 0.0068);
  noseCone.rotation.x = 0.22;
  noseCone.castShadow = false;
  chassisGroup.add(noseCone);

  // White #87 Nose Number Plate
  const numberPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.0048, 0.0004, 0.0028),
    whiteStripeMat
  );
  numberPlate.position.set(0, 0.0033, 0.0066);
  numberPlate.rotation.x = 0.22;
  chassisGroup.add(numberPlate);

  // Left & Right Side Pods
  const sidePodMeshes = [];
  for (const sx of [-0.0044, 0.0044]) {
    const sidePod = new THREE.Mesh(
      new THREE.BoxGeometry(0.0024, 0.0024, 0.0076),
      redFairingMat
    );
    sidePod.position.set(sx, 0.0024, -0.0004);
    sidePod.castShadow = false;
    chassisGroup.add(sidePod);
    sidePodMeshes.push(sidePod);
  }

  // Rear Engine Block (right-rear kart motor + cooling fins) & Rear Wing
  const engineBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.0034, 0.0036, 0.0042),
    chromeMat
  );
  engineBlock.position.set(0.0022, 0.0036, -0.0048);
  engineBlock.castShadow = false;
  chassisGroup.add(engineBlock);

  const rearWing = new THREE.Mesh(
    new THREE.BoxGeometry(0.0096, 0.0007, 0.0024),
    carbonMat
  );
  rearWing.position.set(0, 0.0068, -0.0076);
  rearWing.rotation.x = -0.18;
  rearWing.castShadow = false;
  chassisGroup.add(rearWing);

  // Twin Rear Exhaust Pipes + Realistic Volumetric Mach-Diamond Afterburner Jet
  // Plumes (Zero FPS impact!)
  function createExhaustFlameMaterial(pipePhase) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: {value: 0.0},
        uIntensity: {value: 1.0},
        uPhase: {value: pipePhase},
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        varying float vPlumeU;
        varying float vRadialR;
        varying vec3 vLocalPos;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          // Local coordinates: nozzle exit is at z = 0, jet extends backward along -Z to z = -0.0052
          float u = clamp(-position.z / 0.0052, 0.0, 1.0);
          vPlumeU = u;
          vRadialR = clamp(length(position.xy) / 0.00078, 0.0, 1.0);
          vLocalPos = position;

          // High-frequency turbulent jet flutter along the tail (zero displacement at nozzle u=0)
          float flutter = u * u * 0.00022;
          vec3 displaced = position;
          displaced.x += sin(u * 18.0 - uTime * 48.0 + uPhase) * flutter;
          displaced.y += cos(u * 15.0 - uTime * 42.0 + uPhase * 1.7) * flutter * 0.85;

          vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
          vViewPos = -mvPos.xyz;
          vViewNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uPhase;
        varying float vPlumeU;
        varying float vRadialR;
        varying vec3 vLocalPos;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          float u = clamp(vPlumeU, 0.0, 1.0);

          // Coaxial-safe radial core falloff so the flame stays vivid from 1P Chase Cam directly behind the car
          // while still having a soft Gaussian outer edge with zero hard cone/egg silhouette
          vec3 viewDir = normalize(vViewPos);
          float ndotv = abs(dot(normalize(vViewNormal), viewDir));
          float viewWeight = 0.58 + 0.42 * sqrt(clamp(ndotv, 0.0, 1.0));
          float radialCore = exp(-vRadialR * vRadialR * (2.1 + u * 2.4));
          float radialMask = radialCore * viewWeight;

          // High-frequency advected combustion turbulence & Mach shock diamonds
          float angle = atan(vLocalPos.y, vLocalPos.x);
          float turb1 = sin(u * 22.0 - uTime * 56.0 + angle * 2.0 + uPhase);
          float turb2 = cos(u * 35.0 - uTime * 74.0 - angle * 3.0 + uPhase * 1.3);
          float turbulence = 0.82 + 0.18 * (turb1 * 0.6 + turb2 * 0.4);

          // Crisp internal Mach shock diamond nodes near the nozzle & mid-plume
          float machWave = max(0.0, cos(u * 15.5 - uTime * 34.0 + uPhase * 0.5));
          float machDiamond = pow(machWave, 3.2) * smoothstep(0.85, 0.04, u) * exp(-vRadialR * vRadialR * 3.6);

          // Longitudinal envelope: bright inside the nozzle bore (u=0) with shredded flame tongues at the tip
          float tipCut = clamp(1.0 - u + (turb1 * 0.11 + turb2 * 0.07) * u, 0.0, 1.0);
          float axialEnv = (0.35 + 0.65 * smoothstep(0.0, 0.08, u)) * pow(tipCut, 1.45);

          // Physically inspired motorsport exhaust temperature gradient:
          // 1. Nozzle ring (u = 0..0.22): hot butane-blue plasma + white-yellow Mach core
          // 2. Mid-plume (u = 0.18..0.68): luminous golden-amber afterburner fire
          // 3. Outer sheath & tail (u = 0.48..1.0): rich fiery orange-red
          vec3 butaneBlue = vec3(0.32, 0.76, 1.35);
          vec3 whiteHot = vec3(1.55, 1.38, 0.96);
          vec3 goldenAmber = vec3(1.45, 0.68, 0.12);
          vec3 fieryCrimson = vec3(1.25, 0.22, 0.02);

          vec3 baseCol = mix(butaneBlue, goldenAmber, smoothstep(0.04, 0.34, u));
          baseCol = mix(baseCol, fieryCrimson, smoothstep(0.38, 0.86, u));
          float coreHotness = clamp(radialCore * (1.0 - u * 0.52) + machDiamond * 0.90, 0.0, 1.0);
          vec3 flameRgb = mix(baseCol, whiteHot, pow(coreHotness, 1.35));

          float alpha = clamp(axialEnv * radialMask * turbulence * uIntensity * 1.45, 0.0, 1.0);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(flameRgb * alpha * 1.35, alpha);
        }
      `,
    });
  }

  // Build multi-layered open-ended jet cone + crossed axial flame fins + nozzle
  // bore glow disc
  function buildExhaustJetGeometry() {
    // 1. Outer tapered open-ended cone from z = 0 (r = 0.72mm) to z = -5.2mm (r
    // = 0.22mm)
    const outerCone =
        new THREE.CylinderGeometry(0.00072, 0.00022, 0.0052, 16, 8, true);
    outerCone.rotateX(Math.PI / 2);
    outerCone.translate(0, 0, -0.0026);

    // 2. Inner high-velocity Mach core tube from z = 0 (r = 0.46mm) to z =
    // -4.0mm (r = 0.12mm)
    const innerCore =
        new THREE.CylinderGeometry(0.00046, 0.00012, 0.0040, 14, 6, true);
    innerCore.rotateX(Math.PI / 2);
    innerCore.translate(0, 0, -0.0020);

    // 3. Crossed longitudinal flame fins (+38 deg and -38 deg) so the jet is
    // lush from every angle
    const finA = new THREE.PlaneGeometry(0.00145, 0.0050, 1, 6);
    finA.rotateX(Math.PI / 2);
    finA.rotateZ(0.66);
    finA.translate(0, 0, -0.0025);

    const finB = new THREE.PlaneGeometry(0.00145, 0.0050, 1, 6);
    finB.rotateX(Math.PI / 2);
    finB.rotateZ(-0.66);
    finB.translate(0, 0, -0.0025);

    // 4. Head-on nozzle bore glow disc at z = -0.00025 facing -Z (directly
    // toward 1P Chase Cam!)
    const nozzleDisc = new THREE.CircleGeometry(0.00074, 16);
    nozzleDisc.rotateY(Math.PI);
    nozzleDisc.translate(0, 0, -0.00025);

    return {outerCone, innerCore, finA, finB, nozzleDisc};
  }
  const sharedJetGeos = buildExhaustJetGeometry();

  const flameCones = [];
  for (let i = 0; i < 2; i++) {
    const ex = i === 0 ? -0.00108 : 0.00108;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.00056, 0.00062, 0.0032, 16),
      chromeMat
    );
    pipe.rotation.x = Math.PI / 2 + 0.12;
    pipe.position.set(ex, 0.00215, -0.0076);
    chassisGroup.add(pipe);

    const plumeGroup = new THREE.Group();
    // Anchor right inside the hollow grey/aluminium muffler bore exit and angle
    // slightly upward (+0.18 rad) to match the upswept hot-rod muffler tips so
    // the flames shoot cleanly out of the barrels in 1P Chase Cam
    plumeGroup.position.set(ex, 0.00208, -0.00895);
    plumeGroup.rotation.x = 0.18;
    plumeGroup.visible = false;

    const jetMat = createExhaustFlameMaterial(i * 2.15);
    for (const geo
             of [sharedJetGeos.outerCone,
                 sharedJetGeos.innerCore,
                 sharedJetGeos.finA,
                 sharedJetGeos.finB,
                 sharedJetGeos.nozzleDisc,
    ]) {
      const m = new THREE.Mesh(geo, jetMat);
      m.frustumCulled = false;
      plumeGroup.add(m);
    }

    plumeGroup.userData.jetMat = jetMat;
    plumeGroup.userData.pipeIndex = i;
    chassisGroup.add(plumeGroup);
    flameCones.push(plumeGroup);
  }

  // Soft additive ruby-red tail-light optical glow halo planes (tailGlowL & tailGlowR)
  // Positioned directly in front of the left & right 2x3 tail-light clusters so the rear lamps
  // emit a true ruby-red optical bloom halo instead of looking like flat orange rectangles.
  const tailGlowCanvas = document.createElement('canvas');
  tailGlowCanvas.width = 128;
  tailGlowCanvas.height = 128;
  const tgCtx = tailGlowCanvas.getContext('2d');
  const tgGrad = tgCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  tgGrad.addColorStop(0.0, 'rgba(255, 10, 34, 0.88)');
  tgGrad.addColorStop(0.32, 'rgba(255, 0, 24, 0.56)');
  tgGrad.addColorStop(0.68, 'rgba(220, 0, 18, 0.20)');
  tgGrad.addColorStop(1.0, 'rgba(180, 0, 12, 0.0)');
  tgCtx.fillStyle = tgGrad;
  tgCtx.fillRect(0, 0, 128, 128);
  const tailGlowTex = new THREE.CanvasTexture(tailGlowCanvas);

  const tailGlowGeo = new THREE.PlaneGeometry(0.0038, 0.0024);
  const tailGlowMat = new THREE.MeshBasicMaterial({
    map: tailGlowTex,
    transparent: true,
    opacity: 0.90,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const tailLightGlowPlanes = [];
  for (const tx of [-0.00320, 0.00320]) {
    const tailGlowPlane = new THREE.Mesh(tailGlowGeo, tailGlowMat);
    tailGlowPlane.position.set(tx, 0.00275, -0.00906);
    tailGlowPlane.rotation.y = Math.PI;
    tailGlowPlane.castShadow = false;
    tailGlowPlane.receiveShadow = false;
    chassisGroup.add(tailGlowPlane);
    tailLightGlowPlanes.push(tailGlowPlane);
  }

  // Warm flickering fire light under rear exhaust/tires when sparks emit
  // Disabled on AI opponent instances to preserve mobile/desktop WebGL light budget
  const sparkFireLight = isOpponent
    ? { intensity: 0, position: new THREE.Vector3() }
    : new THREE.PointLight(0xff6818, 0.0, 0.045, 0.0);
  if (!isOpponent) {
    sparkFireLight.position.set(0, 0.0028, -0.009);
    chassisGroup.add(sparkFireLight);
  }

  let fireLightMultiplier = 0.12;
  let fireLightPreviewTimer = 0.0;
  function setFireLightMultiplier(val, triggerPreview = true) {
    fireLightMultiplier = Math.max(0.0, Number(val) || 0.0);
    if (triggerPreview) {
      fireLightPreviewTimer = 0.85;
    }
  }

  // -------------------------------------------------------------------------
  // 2. 1:87 HELMETED DRIVER + STEERING WHEEL
  // -------------------------------------------------------------------------
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.0042, 0.0044, 0.0038),
    carbonMat
  );
  seat.position.set(0, 0.0036, -0.0015);
  seat.rotation.x = -0.22;
  chassisGroup.add(seat);

  // Driver Torso in Pearl White & Electric Blue Racing Suit
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0xf0f4fa,
    roughness: 0.35,
    metalness: 0.08,
  });
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.0036, 0.0038, 0.0028),
    suitMat
  );
  torso.position.set(0, 0.0048, -0.0008);
  torso.rotation.x = 0.14;
  torso.castShadow = false;
  chassisGroup.add(torso);

  // Articulated Driver Helmet Group (tilts into corners!)
  const driverHead = new THREE.Group();
  driverHead.position.set(0, 0.0078, -0.0004);

  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.0022, 20, 18),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.25,
    })
  );
  helmetShell.scale.set(0.95, 1.0, 1.08);
  helmetShell.castShadow = false;
  driverHead.add(helmetShell);

  // Iridescent Gold/Blue Visor
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.00225, 16, 12, -0.9, 1.8, 1.05, 0.75),
    new THREE.MeshStandardMaterial({
      color: 0x1e6bff,
      emissive: new THREE.Color(0x1e6bff),
      emissiveIntensity: 0.65,
      roughness: 0.08,
      metalness: 0.9,
    })
  );
  visor.rotation.y = Math.PI / 2;
  driverHead.add(visor);
  chassisGroup.add(driverHead);

  // Steering Column & Rotating Steering Wheel
  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.0014, 0.00032, 8, 18),
    carbonMat
  );
  steeringWheel.position.set(0, 0.0054, 0.0028);
  steeringWheel.rotation.x = -0.55;
  chassisGroup.add(steeringWheel);

  // -------------------------------------------------------------------------
  // 3. 4 RUBBER SLICK WHEELS (Front Steerable Pivots + All 4 Spinning)
  // -------------------------------------------------------------------------
  const frontPivots = [];
  const wheelMeshes = [];

  function createWheelMesh(isRear = false) {
    const wRadius = isRear ? 0.00215 : 0.00185;
    const wWidth = isRear ? 0.0022 : 0.0017;
    const wGroup = new THREE.Group();

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(wRadius, wRadius, wWidth, 20),
      tireRubberMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = false;
    wGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(wRadius * 0.62, wRadius * 0.62, wWidth * 1.04, 14),
      goldRimMat
    );
    rim.rotation.z = Math.PI / 2;
    wGroup.add(rim);

    return wGroup;
  }

  // Front Left & Front Right Steerable Wheels
  for (const sx of [-0.0056, 0.0056]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.00185, 0.0054);
    const wheel = createWheelMesh(false);
    pivot.add(wheel);
    chassisGroup.add(pivot);
    frontPivots.push(pivot);
    wheelMeshes.push(wheel);
  }

  // Rear Left & Rear Right Drive Wheels (contact patch refs tracked for drift smoke!)
  const rearWheelRefs = { left: null, right: null };
  const rearLeftContactLocal = new THREE.Vector3(-0.0059, 0.00035, -0.0054);
  const rearRightContactLocal = new THREE.Vector3(0.0059, 0.00035, -0.0054);

  for (const sx of [-0.0059, 0.0059]) {
    const wheel = createWheelMesh(true);
    wheel.position.set(sx, 0.00215, -0.0054);
    chassisGroup.add(wheel);
    wheelMeshes.push(wheel);
    if (sx < 0) rearWheelRefs.left = wheel;
    else rearWheelRefs.right = wheel;
  }

  // -------------------------------------------------------------------------
  // 4. MICRO-KART HIGH-INTENSITY 3D LED HEADLIGHT BEAM (Player kart only)
  // -------------------------------------------------------------------------
  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, -0.008, 0.072);
  let headlight = null;
  if (!isOpponent) {
    chassisGroup.add(headlightTarget);
    headlight = new THREE.SpotLight(
      initialProfile?.visual?.lightBeamHex ?? 0xfff4dc,
      9.5,
      0.22,
      Math.PI * 0.34,
      0.78,
      0.0
    );
    headlight.position.set(0, 0.016, 0.0085);
    headlight.target = headlightTarget;
    chassisGroup.add(headlight);
  }

  // -------------------------------------------------------------------------
  // 5. REALISTIC GLOWING FIRE SPARKS EMITTER (Zero Lines, Soft Radial Fire Glow!)
  // -------------------------------------------------------------------------
  const sparkCount = 160;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkColors = new Float32Array(sparkCount * 3);
  const sparkLifeAttr = new Float32Array(sparkCount); // 1.0 = fresh hot ember, 0.0 = expired
  const sparkSizes = new Float32Array(sparkCount);
  const sparkVelocities = [];
  const sparkAges = new Float32Array(sparkCount);
  const sparkMaxAges = new Float32Array(sparkCount);

  for (let i = 0; i < sparkCount; i++) {
    sparkPositions[i * 3 + 1] = -10; // hidden initially
    sparkVelocities.push(new THREE.Vector3());
    sparkAges[i] = 999;
    sparkMaxAges[i] = 0.30;
    sparkLifeAttr[i] = 0.0;
    sparkSizes[i] = 0.65 + Math.random() * 1.15;
    sparkColors[i * 3 + 0] = 1.0;
    sparkColors[i * 3 + 1] = 0.48;
    sparkColors[i * 3 + 2] = 0.08;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  sparkGeo.setAttribute('aLife', new THREE.BufferAttribute(sparkLifeAttr, 1));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSizes, 1));

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uSparkScale: {value: 0.58},
      tSceneDepth: {value: null},
      uNearClip: {value: 0.0015},
      uFarClip: {value: 12.0},
      uFocus: {value: 0.12},
      uAperture: {value: 0.0},
      uMaxBlur: {value: 0.0},
      uResolution: {value: new THREE.Vector2(1440, 900)},
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uSparkScale;
      uniform float uFocus;
      uniform float uAperture;
      uniform float uMaxBlur;
      uniform vec2 uResolution;
      attribute vec3 color;
      attribute float aLife;
      attribute float aSize;
      varying vec3 vColor;
      varying float vLife;
      varying float vViewZ;
      varying float vDofFactor;
      void main() {
        vColor = color;
        vLife = aLife;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewZ = mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;

        // Smooth ember size curve: blooms quickly then shrinks as the ember cools
        float lifeScale = smoothstep(0.0, 0.12, aLife) * (0.38 + 0.62 * pow(aLife, 0.7));
        float basePointSize = clamp((4.8 * uSparkScale * aSize * lifeScale) / max(0.05, -mvPosition.z), 0.0, 16.0);

        // Evaluate optical Depth of Field from the spark's OWN 3D view-space depth (mvPosition.z)
        // instead of the background wall behind it! Keep a generous 65mm in-focus sweet-spot around uFocus
        // so whenever the car is in focus, the entire trailing spark plume stays 100% tack-sharp.
        float rawFactor = uFocus + mvPosition.z;
        float deadzone = max(0.065, uFocus * 0.28);
        float absDiff = max(0.0, abs(rawFactor) - deadzone);
        float normScale = 1.0 / max(0.22, uFocus * 1.15);
        float cocUv = clamp(absDiff * (0.42 + 0.16 * normScale) * uAperture, 0.0, uMaxBlur);
        float cocPx = cocUv * uResolution.y * 0.50;
        vDofFactor = clamp(cocPx / max(1.0, basePointSize), 0.0, 4.0);

        gl_PointSize = aLife > 0.01 ? clamp(basePointSize + cocPx, 0.0, 26.0) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      uniform sampler2D tSceneDepth;
      uniform float uNearClip;
      uniform float uFarClip;
      uniform vec2 uResolution;
      varying vec3 vColor;
      varying float vLife;
      varying float vViewZ;
      varying float vDofFactor;
      void main() {
        if (vLife <= 0.01) discard;
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Hardware depth occlusion against closer opaque 3D geometry (kart body, track, lamp column)
        vec2 screenUv = gl_FragCoord.xy / max(vec2(1.0), uResolution);
        float rawSceneDepth = texture2D(tSceneDepth, screenUv).x;
        float sceneViewZ = perspectiveDepthToViewZ(rawSceneDepth, uNearClip, uFarClip);
        if (sceneViewZ > vViewZ + 0.0015) discard;

        // Soft circular radial fire-ember profile:
        // When in focus (vDofFactor == 0.0), renders a razor-sharp incandescent core + tight ember glow.
        float blurLerp = clamp(vDofFactor * 0.35, 0.0, 1.0);
        float core = exp(-d * d * mix(34.0, 8.0, blurLerp));
        float midFire = exp(-d * d * mix(10.5, 4.5, blurLerp)) * smoothstep(0.5, 0.08, d);
        float outerHalo = pow(max(0.0, 1.0 - d * 2.0), mix(2.2, 1.3, blurLerp)) * 0.65;

        // Temperature color shift as the spark cools over its lifetime (white-yellow -> fiery orange -> deep ember red)
        vec3 deepEmber = vec3(0.92, 0.16, 0.02);
        vec3 midFlame = mix(deepEmber, vColor, clamp(vLife * 1.25, 0.0, 1.0));
        vec3 hotCenter = vec3(1.0, 0.96, 0.82);

        vec3 emberColor = mix(midFlame, hotCenter, clamp(core * 1.2, 0.0, 1.0));
        float energyNorm = 1.0 / (1.0 + vDofFactor * 0.85);
        // HDR intensity > 1.0 at center so UnrealBloomPass gives each spark a soft natural fire glow
        vec3 finalRgb = emberColor * (1.85 * core + 1.15 * midFire + 0.65 * outerHalo) * energyNorm;

        float alpha = clamp((core * 1.1 + midFire * 0.85 + outerHalo * 0.55) * vLife * energyNorm, 0.0, 1.0);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.name = 'KartDriftSparks';

  // -------------------------------------------------------------------------
  // 5B. REALISTIC DRIFTING TIRE SMOKE (Swirling Billowing Vapor from Rear Wheels)
  // -------------------------------------------------------------------------
  const skidCount = 320;
  const skidPositions = new Float32Array(skidCount * 3);
  const skidColors = new Float32Array(skidCount * 3);
  const skidLifeAttr = new Float32Array(skidCount); // 1.0 = fresh at contact patch, 0.0 = dissipated
  const skidProgressAttr = new Float32Array(skidCount); // 0.0 = newborn, 1.0 = fully expanded
  const skidSizes = new Float32Array(skidCount);
  const skidSeeds = new Float32Array(skidCount);
  const skidVelocities = [];
  const skidAges = new Float32Array(skidCount);
  const skidMaxAges = new Float32Array(skidCount);

  for (let i = 0; i < skidCount; i++) {
    skidPositions[i * 3 + 1] = -10; // off-screen initially
    skidVelocities.push(new THREE.Vector3());
    skidAges[i] = 999;
    skidMaxAges[i] = 0.54;
    skidLifeAttr[i] = 0.0;
    skidProgressAttr[i] = 1.0;
    skidSizes[i] = 1.25 + Math.random() * 0.85;
    skidSeeds[i] = Math.random() * 6.28318;
    // Translucent misty tire smoke palette (soft warm-lit rubber vapor & light blue-grey tint)
    skidColors[i * 3 + 0] = 0.90 + Math.random() * 0.08;
    skidColors[i * 3 + 1] = 0.91 + Math.random() * 0.07;
    skidColors[i * 3 + 2] = 0.94 + Math.random() * 0.05;
  }

  const skidGeo = new THREE.BufferGeometry();
  skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPositions, 3));
  skidGeo.setAttribute('color', new THREE.BufferAttribute(skidColors, 3));
  skidGeo.setAttribute('aLife', new THREE.BufferAttribute(skidLifeAttr, 1));
  skidGeo.setAttribute('aProgress', new THREE.BufferAttribute(skidProgressAttr, 1));
  skidGeo.setAttribute('aSize', new THREE.BufferAttribute(skidSizes, 1));
  skidGeo.setAttribute('aSeed', new THREE.BufferAttribute(skidSeeds, 1));

  const skidMat = new THREE.ShaderMaterial({
    uniforms: {
      uSkidScale: { value: 0.58 },
      tSceneDepth: { value: null },
      uNearClip: { value: 0.0015 },
      uFarClip: { value: 12.0 },
      uFocus: { value: 0.12 },
      uAperture: { value: 0.0 },
      uMaxBlur: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      uniform float uSkidScale;
      uniform float uFocus;
      uniform float uAperture;
      uniform float uMaxBlur;
      uniform vec2 uResolution;
      attribute vec3 color;
      attribute float aLife;
      attribute float aProgress;
      attribute float aSize;
      attribute float aSeed;
      varying vec3 vColor;
      varying float vLife;
      varying float vProgress;
      varying float vSeed;
      varying float vViewZ;
      varying float vDofFactor;

      void main() {
        vColor = color;
        vLife = aLife;
        vProgress = aProgress;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewZ = mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;

        // Billowing dispersion: starts tight at rear rubber contact patch, expands ~4.2x into curling cloud
        float expansion = 0.78 + 3.45 * pow(clamp(aProgress, 0.0, 1.0), 0.62);
        float basePointSize = clamp((8.8 * uSkidScale * aSize * expansion) / max(0.035, -mvPosition.z), 0.0, 64.0);

        // Self-depth optical Depth of Field so trailing drift smoke isn't blurred by distant walls
        float rawFactor = uFocus + mvPosition.z;
        float deadzone = max(0.075, uFocus * 0.30);
        float absDiff = max(0.0, abs(rawFactor) - deadzone);
        float normScale = 1.0 / max(0.22, uFocus * 1.15);
        float cocUv = clamp(absDiff * (0.42 + 0.16 * normScale) * uAperture, 0.0, uMaxBlur);
        float cocPx = cocUv * uResolution.y * 0.45;
        vDofFactor = clamp(cocPx / max(1.0, basePointSize), 0.0, 3.0);

        gl_PointSize = aLife > 0.01 ? clamp(basePointSize + cocPx * 0.6, 0.0, 72.0) : 0.0;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      uniform sampler2D tSceneDepth;
      uniform float uNearClip;
      uniform float uFarClip;
      uniform vec2 uResolution;
      varying vec3 vColor;
      varying float vLife;
      varying float vProgress;
      varying float vSeed;
      varying float vViewZ;
      varying float vDofFactor;

      void main() {
        if (vLife <= 0.01) discard;
        vec2 uv = gl_PointCoord - vec2(0.5);

        // Rotate sprite coordinates per-particle over its lifetime to mimic turbulent tire-vortex curl
        float spinAngle = vSeed + vProgress * (1.8 + sin(vSeed) * 1.1);
        float cs = cos(spinAngle);
        float sn = sin(spinAngle);
        vec2 ruv = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);

        // Multi-lobed turbulent cloud silhouette (asymmetrical billowing wisps rather than flat disc)
        float angle = atan(ruv.y, ruv.x);
        float lobeWarp = 0.085 * sin(angle * 3.0 + vSeed * 2.0 + vProgress * 4.5)
                       + 0.055 * cos(angle * 5.0 - vSeed * 3.1);
        float d = length(uv) + lobeWarp * smoothstep(0.04, 0.45, length(uv));
        if (d > 0.5) discard;

        // Soft-particle hardware depth occlusion & curb/chassis contact feathering
        vec2 screenUv = gl_FragCoord.xy / max(vec2(1.0), uResolution);
        float rawSceneDepth = texture2D(tSceneDepth, screenUv).x;
        float sceneViewZ = perspectiveDepthToViewZ(rawSceneDepth, uNearClip, uFarClip);
        float depthFade = smoothstep(-0.0012, 0.0038, vViewZ - sceneViewZ);
        if (depthFade < 0.015) discard;

        // Layered billowing smoke cloud profile
        float swirlTex = 0.86 + 0.14 * sin(ruv.x * 13.0 + vSeed) * cos(ruv.y * 13.0 - vProgress * 5.0);
        float core = exp(-d * d * mix(13.0, 6.5, clamp(vDofFactor * 0.35, 0.0, 1.0)));
        float vapor = exp(-d * d * mix(4.2, 2.8, clamp(vDofFactor * 0.35, 0.0, 1.0))) * smoothstep(0.5, 0.10, d);
        float density = clamp((core * 0.52 + vapor * 0.82) * swirlTex, 0.0, 1.0);

        // Quick emergence from rear tire tread, smooth billowing decay
        float birthBloom = smoothstep(0.0, 0.09, vProgress);
        float decayFade = smoothstep(0.0, 0.14, vLife) * pow(vLife, 0.78);
        float dofFade = 1.0 / (1.0 + vDofFactor * 0.42);
        float alpha = density * birthBloom * decayFade * depthFade * dofFade * 0.58;
        if (alpha < 0.008) discard;

        // Warm lit top highlight & soft rubber-ash vapor undertone
        vec3 baseSmoke = mix(vColor * 0.84, vec3(0.99, 0.99, 1.0), clamp(core * 0.42 + (0.5 - uv.y) * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(baseSmoke, alpha);
      }
    `,
  });

  const skidPoints = new THREE.Points(skidGeo, skidMat);
  skidPoints.frustumCulled = false;
  skidPoints.renderOrder = 1;
  skidPoints.name = 'KartTireSkidSmoke';

  let nextSparkIdx = 0;
  let nextSkidIdx = 0;
  let lastWheelUpdateTime = -1;
  let hadActiveSparks = false;
  let hadActiveSkids = false;
  let prevSteerCmd = 0.0;
  const _worldPos = new THREE.Vector3();
  const _backDir = new THREE.Vector3();
  const _spawnPos = new THREE.Vector3();

  /**
   * Spins all 4 wheels proportional to forward velocity (`speed` in m/s)
   * and steers front wheel pivots to `steerAngle` (`+0.45` for Left `A`, `-0.45` for Right `D`).
   */
  function updateWheels(dt, speed, steerAngle = 0.0) {
    const now = performance.now();
    if (Math.abs(now - lastWheelUpdateTime) < 1e-4) {
      return;
    }
    lastWheelUpdateTime = now;

    const wheelSpinDelta = (speed / 0.002) * dt;
    for (const w of wheelMeshes) {
      w.rotation.x += wheelSpinDelta;
    }

    const targetSteerRad = THREE.MathUtils.clamp(steerAngle, -0.52, 0.52);
    for (const p of frontPivots) {
      p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, targetSteerRad, Math.min(1, dt * 16));
    }
    steeringWheel.rotation.z = targetSteerRad * 1.6;
    driverHead.rotation.z = -targetSteerRad * 0.45;
    driverHead.rotation.y = targetSteerRad * 0.55;
  }

  function updateKartVisuals(dt, state) {
    const steerAngle =
      state.steerAngle !== undefined
        ? state.steerAngle - (state.driftAngle || 0.0) * 0.35
        : -(state.steerInput || 0.0) * 0.45 - (state.driftAngle || 0.0) * 0.35;

    updateWheels(dt, state.speed, steerAngle);

    // 3. Apply drift slip-angle yaw + suspension roll/hop to chassisGroup
    chassisGroup.rotation.y = THREE.MathUtils.lerp(
      chassisGroup.rotation.y,
      state.driftAngle || 0.0,
      Math.min(1, dt * 14)
    );
    chassisGroup.rotation.z = THREE.MathUtils.lerp(
      chassisGroup.rotation.z,
      (state.steerInput || 0.0) * 0.09,
      Math.min(1, dt * 12)
    );
    const idleBob =
      Math.abs(state.speed) > 0.005 ? Math.sin(performance.now() * 0.06) * 0.00018 : 0.0;
    chassisGroup.position.y = (state.hopHeight || 0.0) + idleBob;

    // 4. Volumetric Mach-Diamond Exhaust Flames: active during turbo boost with
    // independent left/right combustion crackle and high-frequency afterburner
    // pulsing
    const isBoosting = state.boostActive > 0;
    const tSec = performance.now() * 0.001;

    for (const pGroup of flameCones) {
      pGroup.visible = isBoosting;
      if (!pGroup.visible) continue;
      const pIdx = pGroup.userData.pipeIndex || 0;
      const phase = pIdx * 1.85;
      const crackle = 0.82 + 0.18 * Math.sin(tSec * 58.0 + phase) +
          0.12 * Math.cos(tSec * 93.0 - phase * 1.4);
      const rScale = 0.96 + 0.08 * Math.sin(tSec * 44.0 + phase);
      const zScale = Math.max(0.55, 0.88 + 0.28 * crackle);
      pGroup.scale.set(rScale, rScale, zScale);
      if (pGroup.userData.jetMat) {
        pGroup.userData.jetMat.uniforms.uTime.value = tSec;
        pGroup.userData.jetMat.uniforms.uIntensity.value =
            Math.min(1.35, 0.92 * crackle);
      }
    }

    if (!isOpponent) {
      // 5. Emit & step realistic glowing fire sparks
      const kScale = kartRoot.scale.x || 0.58;
      sparkMat.uniforms.uSparkScale.value = kScale;

      const isEmitting =
        (state.isDrifting || isBoosting || state.curbRumble > 0.2 || Math.abs(state.steerInput || 0) > 0.32) &&
        Math.abs(state.speed) > 0.03;
      const emitCount = isEmitting ? 6 : 0;

      if (fireLightPreviewTimer > 0) {
        fireLightPreviewTimer = Math.max(0.0, fireLightPreviewTimer - dt);
      }
      const showFireLight = isEmitting || fireLightPreviewTimer > 0;
      const baseFireIntensity = 0.35 + Math.random() * 0.20;
      sparkFireLight.intensity = showFireLight
        ? baseFireIntensity * fireLightMultiplier
        : THREE.MathUtils.lerp(sparkFireLight.intensity, 0.0, Math.min(1, dt * 12));

      if (emitCount > 0) {
        kartRoot.getWorldPosition(_worldPos);
        _backDir.copy(state.tangent).multiplyScalar(-1);

        for (let e = 0; e < emitCount; e++) {
          const idx = nextSparkIdx % sparkCount;
          nextSparkIdx++;
          const sideSign = e % 2 === 0 ? -1 : 1;
          _spawnPos
            .copy(_worldPos)
            .addScaledVector(state.right, sideSign * (0.0044 + Math.random() * 0.0018) * kScale)
            .addScaledVector(_backDir, (0.0060 + Math.random() * 0.0028) * kScale)
            .addScaledVector(state.normal, (0.0009 + Math.random() * 0.0009) * kScale);

          sparkPositions[idx * 3 + 0] = _spawnPos.x;
          sparkPositions[idx * 3 + 1] = _spawnPos.y;
          sparkPositions[idx * 3 + 2] = _spawnPos.z;

          const vScale = 0.65 + 0.35 * kScale;
          sparkVelocities[idx]
            .copy(_backDir)
            .multiplyScalar((0.12 + Math.random() * 0.22) * vScale)
            .addScaledVector(state.normal, (0.045 + Math.random() * 0.11) * vScale)
            .addScaledVector(state.right, (Math.random() - 0.5) * 0.12 * vScale);

          sparkAges[idx] = 0.0;
          sparkMaxAges[idx] = 0.20 + Math.random() * 0.18;
          sparkLifeAttr[idx] = 1.0;
          sparkSizes[idx] = 0.65 + Math.random() * 1.15;

          sparkColors[idx * 3 + 0] = 1.0;
          sparkColors[idx * 3 + 1] = 0.36 + Math.random() * 0.46;
          sparkColors[idx * 3 + 2] = 0.04 + Math.random() * 0.14;
        }
      }

      let activeSparksNow = false;
      if (emitCount > 0 || hadActiveSparks) {
        for (let i = 0; i < sparkCount; i++) {
          const maxAge = sparkMaxAges[i] || 0.28;
          if (sparkAges[i] < maxAge) {
            activeSparksNow = true;
            sparkAges[i] += dt;
            sparkLifeAttr[i] = Math.max(0.0, 1.0 - sparkAges[i] / maxAge);

            sparkPositions[i * 3 + 0] += sparkVelocities[i].x * dt;
            sparkPositions[i * 3 + 1] += sparkVelocities[i].y * dt;
            sparkPositions[i * 3 + 2] += sparkVelocities[i].z * dt;
            sparkVelocities[i].multiplyScalar(Math.max(0.88, 1.0 - 2.4 * dt));
            sparkVelocities[i].y -= 0.36 * dt;
          } else {
            sparkLifeAttr[i] = 0.0;
            sparkPositions[i * 3 + 1] = -10.0;
          }
        }
        sparkGeo.attributes.position.needsUpdate = true;
        sparkGeo.attributes.color.needsUpdate = true;
        sparkGeo.attributes.aLife.needsUpdate = true;
        hadActiveSparks = activeSparksNow;
      }

      // 6. Emit & step realistic surface-tinted drifting tire smoke
      skidMat.uniforms.uSkidScale.value = kScale;

    const speedMag = Math.abs(state.speed || 0.0);
    const steerCmd =
      state.steerInput !== undefined ? state.steerInput : (state.turnRight || 0.0);
    const steerMag = Math.max(Math.abs(steerCmd), Math.abs(state.turnRight || 0.0) * 0.9);
    const steerAngleMag = Math.abs(steerAngle || 0.0);
    const steerSnapDelta = Math.abs(steerCmd - prevSteerCmd);
    prevSteerCmd = steerCmd;

    // Sharp turn detection: high steering input, sharp wheel angle, sudden snap-turn, or active corner drift
    const isSharpTurn =
      (steerMag > 0.25 || steerAngleMag > 0.14 || state.isDrifting || (steerSnapDelta > 0.30 && steerMag > 0.18)) &&
      speedMag > 0.025;

    // Heavy brake detection: active brake flag, negative throttle while moving forward, or hard deceleration
    const isHeavyBrake =
      speedMag > 0.018 &&
      (Boolean(state.isBraking) ||
        (state.throttle !== undefined && state.throttle < -0.15) ||
        (state.accel !== undefined && state.accel < -0.42));

    let emitLeftCount = 0;
    let emitRightCount = 0;

    if (isHeavyBrake) {
      // Symmetrical tire scrub & lockup from both rear tires during heavy braking
      const brakeIntensity = Math.min(1.0, speedMag / 0.09);
      const perWheel = Math.floor(2 + brakeIntensity * 2); // 2 to 4 puffs per rear wheel per frame
      emitLeftCount += perWheel;
      emitRightCount += perWheel;
    }

    if (isSharpTurn) {
      // Sharp cornering & drifting: outside rear tire carries high lateral slip load, inside rear tire emits secondary trail
      const speedLoad = Math.min(1.0, speedMag / 0.12);
      const turnIntensity = Math.min(
        1.0,
        Math.max(steerMag, steerAngleMag / 0.45, state.isDrifting ? 0.88 : 0.0) * (0.45 + 0.55 * speedLoad)
      );
      const snapBonus = steerSnapDelta > 0.30 ? 2 : 0;
      const outsidePuffs = Math.floor(2 + turnIntensity * 4) + snapBonus; // 2 to 8 puffs
      const insidePuffs =
        state.isDrifting || steerMag > 0.42
          ? Math.floor(1 + turnIntensity * 2.5)
          : 0;

      // Turning Left: outside wheel is Right (+X), Turning Right: outside wheel is Left (-X)
      const isTurnLeft =
        steerCmd < -0.05 ||
        steerAngle > 0.05 ||
        (state.driftDir !== undefined && state.driftDir < 0);

      if (isTurnLeft) {
        emitRightCount += outsidePuffs;
        emitLeftCount += insidePuffs;
      } else {
        emitLeftCount += outsidePuffs;
        emitRightCount += insidePuffs;
      }
    }

    const totalSkidToEmit = emitLeftCount + emitRightCount;
    if (totalSkidToEmit > 0) {
      // Ensure chassis world matrix reflects current drift yaw & suspension roll before converting rear contact points
      kartRoot.updateMatrixWorld(true);
      _backDir.copy(state.tangent).multiplyScalar(-1);

      // Helper to spawn a drifting smoke puff directly from the drifted rear tire contact patch
      const spawnPuff = (sideSign, isLoadedOutside) => {
        const idx = nextSkidIdx % skidCount;
        nextSkidIdx++;

        const contactLocal = sideSign < 0 ? rearLeftContactLocal : rearRightContactLocal;
        _spawnPos.set(
          contactLocal.x + (Math.random() - 0.5) * 0.0009,
          contactLocal.y + Math.random() * 0.0004,
          contactLocal.z + (Math.random() - 0.5) * 0.0011
        );
        chassisGroup.localToWorld(_spawnPos);

        skidPositions[idx * 3 + 0] = _spawnPos.x;
        skidPositions[idx * 3 + 1] = _spawnPos.y;
        skidPositions[idx * 3 + 2] = _spawnPos.z;

        const vScale = 0.70 + 0.30 * kScale;
        const backVel =
          Math.min(0.052, speedMag * 0.34) + 0.010 + Math.random() * 0.016;
        const upVel = 0.011 + Math.random() * 0.019;
        // Outward lateral tire-slip kick opposite the steering turn direction
        const driftSlipPush =
          (state.driftDir || Math.sign(steerCmd) || sideSign) * -0.006 +
          sideSign * 0.005 +
          (Math.random() - 0.5) * 0.010;

        skidVelocities[idx]
          .copy(_backDir)
          .multiplyScalar(backVel * vScale)
          .addScaledVector(state.normal, upVel * vScale)
          .addScaledVector(state.right, driftSlipPush * vScale);

        skidAges[idx] = 0.0;
        skidMaxAges[idx] = (isLoadedOutside ? 0.44 : 0.36) + Math.random() * 0.18;
        skidLifeAttr[idx] = 1.0;
        skidProgressAttr[idx] = 0.0;
        skidSizes[idx] = (isLoadedOutside ? 1.35 : 1.05) + Math.random() * 0.85;
        skidSeeds[idx] = Math.random() * 6.28318;

        const surfHex = state.surfaceParticleColor ?? 0xe6e8ee;
        const sr = ((surfHex >> 16) & 0xff) / 255;
        const sg = ((surfHex >> 8) & 0xff) / 255;
        const sb = (surfHex & 0xff) / 255;
        const dustTint = Math.random() * 0.08;
        skidColors[idx * 3 + 0] = THREE.MathUtils.clamp(sr * 0.5 + 0.46 + dustTint, 0, 1);
        skidColors[idx * 3 + 1] = THREE.MathUtils.clamp(sg * 0.5 + 0.46 + dustTint * 0.9, 0, 1);
        skidColors[idx * 3 + 2] = THREE.MathUtils.clamp(sb * 0.5 + 0.46 + dustTint * 0.5, 0, 1);
      };

      const leftDominant = emitLeftCount >= emitRightCount;
      for (let e = 0; e < emitLeftCount; e++) {
        spawnPuff(-1, leftDominant);
      }
      for (let e = 0; e < emitRightCount; e++) {
        spawnPuff(1, !leftDominant);
      }
    }

    let activeSkidsNow = false;
    if (totalSkidToEmit > 0 || hadActiveSkids) {
      for (let i = 0; i < skidCount; i++) {
        const maxAge = skidMaxAges[i] || 0.48;
        if (skidAges[i] < maxAge) {
          activeSkidsNow = true;
          skidAges[i] += dt;
          const prog = Math.min(1.0, skidAges[i] / maxAge);
          skidLifeAttr[i] = Math.max(0.0, 1.0 - prog);
          skidProgressAttr[i] = prog;

          skidPositions[i * 3 + 0] += skidVelocities[i].x * dt;
          skidPositions[i * 3 + 1] += skidVelocities[i].y * dt;
          skidPositions[i * 3 + 2] += skidVelocities[i].z * dt;

          // Air drag + subtle rising thermal plume buoyancy
          skidVelocities[i].multiplyScalar(Math.max(0.78, 1.0 - 4.4 * dt));
          skidVelocities[i].addScaledVector(state.normal, 0.011 * dt);
        } else {
          skidLifeAttr[i] = 0.0;
          skidProgressAttr[i] = 1.0;
          skidPositions[i * 3 + 1] = -10.0;
        }
      }
      skidGeo.attributes.position.needsUpdate = true;
      skidGeo.attributes.color.needsUpdate = true;
      skidGeo.attributes.aLife.needsUpdate = true;
      skidGeo.attributes.aProgress.needsUpdate = true;
      skidGeo.attributes.aSize.needsUpdate = true;
      skidGeo.attributes.aSeed.needsUpdate = true;
      hadActiveSkids = activeSkidsNow;
    }
    } // end !isOpponent
  }

  // Group holding customizable Garage attachments (bumpers, roll cage, lights, decals)
  const customKitGroup = new THREE.Group();
  customKitGroup.name = 'GarageCustomKit';
  chassisGroup.add(customKitGroup);

  // Group holding the procedural meshes so they can be hidden cleanly when kart_1to87.glb attaches
  const proceduralParts = [
    floorPan,
    noseCone,
    numberPlate,
    ...sidePodMeshes,
    engineBlock,
    rearWing,
    seat,
    torso,
    driverHead,
    steeringWheel,
    ...frontPivots,
    wheelMeshes[2],
    wheelMeshes[3],
  ];

  let attachedGlbScene = null;
  let cockpitRoadOnly = false;
  let activeProfileState = initialProfile;

  function rebuildCustomKit(visual) {
    while (customKitGroup.children.length > 0) {
      const ch = customKitGroup.children.pop();
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }

    const bumperMat = new THREE.MeshStandardMaterial({
      color: visual.bumperHex ?? 0x9aa4b2,
      roughness: 0.35,
      metalness: 0.65,
    });
    const cageMat = new THREE.MeshStandardMaterial({
      color: visual.cageHex ?? 0x252b34,
      roughness: 0.38,
      metalness: 0.55,
    });

    if (visual.bumperStyle === 'bash') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.0118, 0.0022, 0.0022), bumperMat);
      bar.position.set(0, 0.0022, 0.0094);
      customKitGroup.add(bar);
    } else if (visual.bumperStyle === 'splitter') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.0114, 0.0008, 0.0032), bumperMat);
      lip.position.set(0, 0.0012, 0.0092);
      customKitGroup.add(lip);
    } else {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.00042, 0.00042, 0.0108, 10), bumperMat);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, 0.002, 0.0092);
      customKitGroup.add(tube);
    }

    if (visual.cageStyle === 'full') {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.0044, 0.00045, 8, 16, Math.PI), cageMat);
      arch.position.set(0, 0.0056, -0.0012);
      customKitGroup.add(arch);
      for (const sx of [-0.0036, 0.0036]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.00038, 0.00038, 0.0068, 8), cageMat);
        strut.rotation.x = 0.65;
        strut.position.set(sx, 0.0068, 0.0022);
        customKitGroup.add(strut);
      }
    } else if (visual.cageStyle === 'wing') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.0124, 0.0008, 0.0032), cageMat);
      wing.position.set(0, 0.0086, -0.0076);
      wing.rotation.x = -0.2;
      customKitGroup.add(wing);
    } else {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.0039, 0.0004, 8, 14, Math.PI), cageMat);
      hoop.position.set(0, 0.0056, -0.0022);
      customKitGroup.add(hoop);
    }

    const glowMat = new THREE.MeshBasicMaterial({ color: visual.lightBeamHex ?? 0xffebc2 });
    if (visual.lightBarStyle === 'roof_led') {
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.0064, 0.001, 0.0012), glowMat);
      ledBar.position.set(0, 0.0098, -0.0008);
      customKitGroup.add(ledBar);
    } else if (visual.lightBarStyle === 'rally_pods') {
      for (const sx of [-0.0022, 0.0022]) {
        const pod = new THREE.Mesh(new THREE.SphereGeometry(0.00095, 10, 8), glowMat);
        pod.position.set(sx, 0.0038, 0.0084);
        customKitGroup.add(pod);
      }
    } else {
      for (const sx of [-0.0028, 0.0028]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.0009, 0.0006), glowMat);
        lamp.position.set(sx, 0.0028, 0.0090);
        customKitGroup.add(lamp);
      }
    }

    const decalMat = new THREE.MeshStandardMaterial({
      color: visual.decalHex ?? 0xffffff,
      roughness: 0.25,
      metalness: 0.15,
    });
    if (visual.decalPattern === 'stripes') {
      for (const sx of [-0.0014, 0.0014]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.0009, 0.0003, 0.0052), decalMat);
        stripe.position.set(sx, 0.00345, 0.0064);
        stripe.rotation.x = 0.22;
        customKitGroup.add(stripe);
      }
    } else if (visual.decalPattern === 'bolt') {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.0036, 0.00035, 0.0012), decalMat);
      bolt.position.set(0, 0.0035, 0.0065);
      bolt.rotation.y = 0.42;
      bolt.rotation.x = 0.22;
      customKitGroup.add(bolt);
    }
  }

  function applyVehicleProfile(profile) {
    if (!profile || !profile.visual) return;
    activeProfileState = profile;
    const v = profile.visual;

    redFairingMat.color.setHex(v.primaryHex ?? 0xff6a1a);
    redFairingMat.roughness = v.roughness ?? 0.28;
    redFairingMat.metalness = v.metallic ?? 0.28;
    carbonMat.color.setHex(v.secondaryHex ?? 0x1e2530);
    goldRimMat.color.setHex(v.rimHex ?? 0xd0d7e2);
    tireRubberMat.color.setHex(v.tireHex ?? 0x1c1e22);
    whiteStripeMat.color.setHex(v.decalHex ?? 0xffffff);

    if (headlight) {
      headlight.color.setHex(v.lightBeamHex ?? 0xfff4dc);
    }

    const cs = v.chassisScale || [1, 1, 1];
    chassisGroup.scale.set(cs[0], cs[1], cs[2]);

    const wr = v.wheelRadiusMult || 1.0;
    const ww = v.wheelWidthMult || 1.0;
    for (const w of wheelMeshes) {
      if (w && !w.name?.startsWith('Wheel_')) {
        w.scale.set(ww, wr, wr);
      }
    }

    rebuildCustomKit(v);
    setCockpitRoadOnly(cockpitRoadOnly);
  }

  if (initialProfile) {
    applyVehicleProfile(initialProfile);
  } else {
    rebuildCustomKit({
      bumperStyle: 'tubular',
      bumperHex: 0x9aa4b2,
      cageStyle: 'hoop',
      cageHex: 0x252b34,
      lightBeamHex: 0xffebc2,
      lightBarStyle: 'single',
      decalPattern: 'number',
      decalHex: 0xffffff,
    });
  }

  function setCockpitRoadOnly(isRoadOnly) {
    cockpitRoadOnly = Boolean(isRoadOnly);
    kartShadowQuad.visible = !cockpitRoadOnly;
    const useProcedural =
      !attachedGlbScene ||
      (activeProfileState &&
        (activeProfileState.id !== 'beach_buggy' ||
          activeProfileState.loadout?.wheels !== 'all_terrain' ||
          activeProfileState.loadout?.paint !== 'sunburst_orange'));

    if (attachedGlbScene) {
      attachedGlbScene.visible = !cockpitRoadOnly && !useProcedural;
    }
    for (const part of proceduralParts) {
      if (part) part.visible = !cockpitRoadOnly && useProcedural;
    }
    customKitGroup.visible = !cockpitRoadOnly;
    for (const plane of tailLightGlowPlanes) {
      if (plane) plane.visible = !cockpitRoadOnly;
    }
  }

  function attachGlbKart(glbScene) {
    attachedGlbScene = glbScene;
    glbScene.position.set(0, 0, 0);
    glbScene.rotation.set(0, 0, 0);
    kartShadowQuad.visible = !cockpitRoadOnly;
    setCockpitRoadOnly(cockpitRoadOnly);

    function attachKartReadabilityRimShader(mat, cacheKey, minFloorStrength, topFillStrength, rimStrength) {
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          vec3 kViewDir = normalize( vViewPosition );
          float kNdotV = clamp( abs( dot( normal, kViewDir ) ), 0.0, 1.0 );
          float kGrazing = pow( 1.0 - kNdotV, 2.15 );
          float kTopFill = clamp( normal.y * 0.65 + normal.z * 0.35, 0.0, 1.0 );
          vec3 minFloorRgb = diffuseColor.rgb * (${minFloorStrength.toFixed(3)} + ${topFillStrength.toFixed(3)} * kTopFill);
          vec3 rimHighlightRgb = mix(diffuseColor.rgb, vec3(1.0, 0.97, 0.92), 0.48) * (kGrazing * ${rimStrength.toFixed(3)});
          gl_FragColor.rgb = max(gl_FragColor.rgb, minFloorRgb) + rimHighlightRgb * (0.45 + 0.55 * kTopFill);
          #include <dithering_fragment>
          `
        );
      };
    }

    const glbFrontWheels = [];
    const glbAllWheels = [];
    glbScene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
        if (child.geometry && !child.geometry.attributes.normal) {
          child.geometry.computeVertexNormals();
        }
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (!mat) continue;
          const mName = (mat.name || '').toLowerCase();
          if (mName.includes('visor')) {
            // Unmistakable deep jet-black helmet visor shield & recessed exhaust bores
            if (mat.color) mat.color.setHex(0x050608);
            mat.roughness = 0.14;
            mat.metalness = 0.08;
            mat.envMapIntensity = 0.22;
            if (mat.emissive) mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0.0;
            mat.needsUpdate = true;
          } else if (mName.includes('helmet') || mName.includes('white')) {
            // Crisp Pearl White for the smooth full-face racing helmet, shoulder stripes, wing trailing-edge stripe & flush painted "4"
            if (mat.color) mat.color.setHex(0xf4f6fa);
            mat.roughness = 0.20;
            mat.metalness = 0.08;
            mat.envMapIntensity = 0.95;
            if (mat.emissive) mat.emissive.setHex(0x181c24);
            mat.emissiveIntensity = 0.12;
            attachKartReadabilityRimShader(mat, 'kart_white_rim_v1', 0.22, 0.28, 0.18);
            mat.needsUpdate = true;
          } else if (mName.includes('crimson') || mName.includes('red')) {
            // Reflective metallic crimson racing body & constant-width helmet stripe with readability floor + grazing rim
            if (mat.color) mat.color.setHex(0xe01b24);
            mat.roughness = 0.20;
            mat.metalness = 0.48;
            mat.envMapIntensity = 1.35;
            attachKartReadabilityRimShader(mat, 'kart_crimson_rim_v1', 0.28, 0.34, 0.26);
            mat.needsUpdate = true;
          } else if (mName.includes('gold')) {
            // Warm racing gold shoulder stripes & brushed brass/gold central muffler cans
            if (mat.color) mat.color.setHex(0xf0be3c);
            mat.roughness = 0.24;
            mat.metalness = 0.78;
            mat.envMapIntensity = 1.15;
            attachKartReadabilityRimShader(mat, 'kart_gold_rim_v1', 0.24, 0.30, 0.24);
            mat.needsUpdate = true;
          } else if (mName.includes('gunmetal')) {
            // Lighter anodized titanium/silver-grey (#3e4756) for louvered engine cover, spoiler wing & headlamp bezels
            if (mat.color) mat.color.setHex(0x3e4756);
            mat.roughness = 0.26;
            mat.metalness = 0.58;
            mat.envMapIntensity = 1.30;
            attachKartReadabilityRimShader(mat, 'kart_gunmetal_rim_v1', 0.28, 0.36, 0.30);
            mat.needsUpdate = true;
          } else if (mName.includes('suit')) {
            if (mat.color) mat.color.setHex(0x2a303c);
            mat.roughness = 0.50;
            mat.metalness = 0.12;
            mat.envMapIntensity = 0.85;
            attachKartReadabilityRimShader(mat, 'kart_suit_rim_v1', 0.20, 0.24, 0.16);
            mat.needsUpdate = true;
          } else if (mName.includes('tire') || mName.includes('rubber')) {
            if (mat.color) mat.color.setHex(0x16191e);
            mat.roughness = 0.72;
            mat.metalness = 0.06;
            mat.envMapIntensity = 0.65;
            attachKartReadabilityRimShader(mat, 'kart_tire_rim_v1', 0.14, 0.18, 0.14);
            mat.needsUpdate = true;
          } else if (mName.includes('headlight')) {
            if (mat.color) mat.color.setHex(0xffffff);
            if (mat.emissive) mat.emissive.setHex(0xfff4d8);
            mat.emissiveIntensity = 2.2;
            mat.roughness = 0.08;
            mat.needsUpdate = true;
          } else if (mName.includes('rainlight') || mName.includes('taillight')) {
            if (mat.color) mat.color.setHex(0xff0010);
            if (mat.emissive) mat.emissive.setHex(0xff0018);
            mat.emissiveIntensity = 1.35;
            mat.roughness = 0.08;
            mat.toneMapped = false;
            mat.customProgramCacheKey = () => 'tail_led_ruby_glow_v1';
            mat.onBeforeCompile = (shader) => {
              shader.vertexShader = shader.vertexShader.replace(
                '#include <common>',
                `#include <common>\nvarying vec3 vLedLocalPos;`
              );
              shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>\nvLedLocalPos = position;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <common>',
                `#include <common>\nvarying vec3 vLedLocalPos;`
              );
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `
                // Ruby-red segmented LED lens gradient: deep crimson bevel edge (#e60018) to hot ruby core (#ff2a44)
                float ax = abs(vLedLocalPos.x);
                float uCluster = clamp((ax - 0.00218) / 0.00212, 0.0, 1.0);
                float segU = fract(uCluster * 3.0) - 0.5;
                float rowCenterY = vLedLocalPos.y > 0.00276 ? 0.00309 : 0.00244;
                float segV = clamp((vLedLocalPos.y - rowCenterY) / 0.00025, -1.0, 1.0);
                float edgeDist = max(abs(segU) * 2.0, abs(segV));
                float diodeCore = exp(- (segU * segU * 7.5 + segV * segV * 2.8));
                float rimShade = smoothstep(1.0, 0.25, edgeDist);
                vec3 deepCrimson = vec3(0.58, 0.0, 0.014);
                vec3 hotRubyCore = vec3(1.42, 0.0, 0.048);
                vec3 rubyLedRgb = mix(deepCrimson, hotRubyCore, clamp(diodeCore * 0.85 + rimShade * 0.25, 0.0, 1.0));
                gl_FragColor = vec4(rubyLedRgb, 1.0);
                #include <dithering_fragment>
                `
              );
            };
            mat.needsUpdate = true;
          } else if (mName.includes('chrome')) {
            if (mat.color) mat.color.setHex(0x7d8796);
            mat.roughness = 0.30;
            mat.metalness = 0.82;
            mat.envMapIntensity = 0.65;
            attachKartReadabilityRimShader(mat, 'kart_chrome_rim_v2', 0.14, 0.18, 0.12);
            mat.needsUpdate = true;
          }
        }
      }
      if (child.name === 'Wheel_FL' || child.name === 'Wheel_FR') {
        glbFrontWheels.push(child);
        glbAllWheels.push(child);
      } else if (child.name === 'Wheel_RL' || child.name === 'Wheel_RR') {
        glbAllWheels.push(child);
        // Sync rear wheel contact patch offsets to actual GLB rear tire positions when offset from origin
        if (Math.abs(child.position.x) > 0.001) {
          const targetContact = child.name === 'Wheel_RL' ? rearLeftContactLocal : rearRightContactLocal;
          targetContact.set(child.position.x, 0.00035, child.position.z);
        }
      }
    });

    chassisGroup.add(glbScene);
    // Register GLB wheels for 60FPS spin & steering
    if (glbAllWheels.length > 0) {
      wheelMeshes.push(...glbAllWheels);
    }
    if (glbFrontWheels.length > 0) {
      frontPivots.push(...glbFrontWheels);
    }
  }

  return {
    group: kartRoot,
    kartRoot,
    chassisGroup,
    sparkPoints,
    skidPoints,
    sparkFireLight,
    setFireLightMultiplier,
    setCockpitRoadOnly,
    applyVehicleProfile,
    updateWheels,
    update: (st, dt) => updateKartVisuals(dt, st),
    updateKartVisuals,
    attachGlbKart,
  };
}
