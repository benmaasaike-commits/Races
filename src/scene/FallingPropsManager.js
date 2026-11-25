import * as THREE from 'three';

/**
 * Manages interactive falling/tumbling desk objects (pens, highlighters, pencils, erasers,
 * rulers, sticky note pads, domino markers) that can be knocked over or toppled by the kart,
 * nudged by player clicks, and dynamically tumble with realistic physics.
 */
export class FallingPropsManager {
  constructor(sceneOrOptions = null, maybeOptions = {}) {
    const isSceneObj = sceneOrOptions && typeof sceneOrOptions.add === 'function';
    const scene = isSceneObj ? sceneOrOptions : maybeOptions?.scene || null;
    const options = isSceneObj ? maybeOptions : (sceneOrOptions || {});

    this.scene = scene;
    this.audioSynth = options.audioSynth || null;
    this.onPropTopple = options.onPropTopple || null;
    this.propsGroup = new THREE.Group();
    this.propsGroup.name = 'InteractiveFallingPropsGroup';
    if (this.scene) {
      this.scene.add(this.propsGroup);
    }

    this.items = [];
    this.tempVec = new THREE.Vector3();
    this.tempVec2 = new THREE.Vector3();
    this.tempQuat = new THREE.Quaternion();

    this.deskBounds = {
      minX: -0.54,
      maxX: 0.54,
      minZ: -0.29,
      maxZ: 0.29,
      tableY: 0.000,
      floorY: -0.720,
    };

    this.initSharedMaterials();
    this.buildProps();
  }

  get group() {
    return this.propsGroup;
  }

  dispose() {
    this.propsGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
  }

  initSharedMaterials() {
    this.materials = {
      penPlasticBlack: new THREE.MeshStandardMaterial({
        color: 0x111317,
        roughness: 0.28,
        metalness: 0.15,
      }),
      penPlasticBlue: new THREE.MeshStandardMaterial({
        color: 0x0044cc,
        roughness: 0.22,
        metalness: 0.20,
      }),
      penPlasticRed: new THREE.MeshStandardMaterial({
        color: 0xd61c28,
        roughness: 0.22,
        metalness: 0.18,
      }),
      penClearBarrel: new THREE.MeshStandardMaterial({
        color: 0xf5f8ff,
        roughness: 0.15,
        metalness: 0.08,
        transparent: true,
        opacity: 0.78,
      }),
      penRubberGrip: new THREE.MeshStandardMaterial({
        color: 0x1b1d24,
        roughness: 0.85,
        metalness: 0.02,
      }),
      chromeClip: new THREE.MeshStandardMaterial({
        color: 0xd8dde8,
        roughness: 0.18,
        metalness: 0.92,
      }),
      brassFerrule: new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.28,
        metalness: 0.85,
      }),
      highlighterYellow: new THREE.MeshStandardMaterial({
        color: 0xf3ea10,
        roughness: 0.35,
        metalness: 0.08,
        emissive: new THREE.Color(0xf3ea10),
        emissiveIntensity: 0.25,
      }),
      highlighterMint: new THREE.MeshStandardMaterial({
        color: 0x48e5b6,
        roughness: 0.35,
        metalness: 0.08,
        emissive: new THREE.Color(0x48e5b6),
        emissiveIntensity: 0.22,
      }),
      pencilYellowHex: new THREE.MeshStandardMaterial({
        color: 0xf7b71d,
        roughness: 0.42,
        metalness: 0.05,
      }),
      pencilGraphite: new THREE.MeshStandardMaterial({
        color: 0x24272c,
        roughness: 0.30,
        metalness: 0.50,
      }),
      pencilWoodShaved: new THREE.MeshStandardMaterial({
        color: 0xdfbc8e,
        roughness: 0.75,
        metalness: 0.02,
      }),
      eraserPink: new THREE.MeshStandardMaterial({
        color: 0xef7a85,
        roughness: 0.88,
        metalness: 0.01,
      }),
      eraserWhiteVinyl: new THREE.MeshStandardMaterial({
        color: 0xf7f8fb,
        roughness: 0.72,
        metalness: 0.02,
      }),
      eraserBlueSleeve: new THREE.MeshStandardMaterial({
        color: 0x0055b8,
        roughness: 0.45,
        metalness: 0.08,
      }),
      steelRuler: new THREE.MeshStandardMaterial({
        color: 0xc8cdd6,
        roughness: 0.24,
        metalness: 0.88,
      }),
      stickyNoteCanary: new THREE.MeshStandardMaterial({
        color: 0xfff468,
        roughness: 0.82,
        metalness: 0.02,
      }),
      dominoTeal: new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.30,
        metalness: 0.12,
      }),
      dominoCoral: new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        roughness: 0.30,
        metalness: 0.12,
      }),
      dominoAmber: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.30,
        metalness: 0.12,
      }),
    };
  }

  /**
   * Builds the collection of interactive falling pens, highlighters, pencils, rulers,
   * erasers, and sticky notes positioned at dynamic places on the desk.
   */
  buildProps() {
    // 1. Classic Pilot G2 Black Gel Pen (standing leaning or lying near Sector 3/5)
    this.addPen({
      id: 'pen_pilot_g2_black',
      type: 'pen',
      initialPos: new THREE.Vector3(0.08, 0.0042, 0.035),
      initialRot: new THREE.Euler(0, 0.65, 0),
      bodyColor: this.materials.penPlasticBlack,
      clipColor: this.materials.chromeClip,
      gripColor: this.materials.penRubberGrip,
      hasCap: false,
      length: 0.138,
      radius: 0.0042,
    });

    // 2. Translucent BIC Blue Ballpoint Pen
    this.addPen({
      id: 'pen_bic_blue',
      type: 'pen',
      initialPos: new THREE.Vector3(-0.065, 0.0040, 0.048),
      initialRot: new THREE.Euler(0, -0.42, 0),
      bodyColor: this.materials.penClearBarrel,
      clipColor: this.materials.penPlasticBlue,
      gripColor: this.materials.penPlasticBlue,
      hasCap: true,
      length: 0.142,
      radius: 0.0039,
    });

    // 3. Fluorescent Yellow Chisel-Tip Highlighter
    this.addHighlighter({
      id: 'highlighter_yellow',
      initialPos: new THREE.Vector3(0.142, 0.0065, 0.015),
      initialRot: new THREE.Euler(0, 1.15, 0),
      colorMat: this.materials.highlighterYellow,
      length: 0.112,
      radius: 0.0068,
    });

    // 4. Pastel Mint Green Highlighter
    this.addHighlighter({
      id: 'highlighter_mint',
      initialPos: new THREE.Vector3(-0.165, 0.0065, 0.052),
      initialRot: new THREE.Euler(0, -0.78, 0),
      colorMat: this.materials.highlighterMint,
      length: 0.112,
      radius: 0.0068,
    });

    // 5. Classic Dixon Ticonderoga #2 Yellow Hexagonal Pencil
    this.addPencil({
      id: 'pencil_yellow_hex',
      initialPos: new THREE.Vector3(0.220, 0.0038, 0.038),
      initialRot: new THREE.Euler(0, 0.18, 0),
      length: 0.135,
      radius: 0.0038,
    });

    // 6. Matte Silver Mechanical Drafting Pencil
    this.addMechanicalPencil({
      id: 'pencil_mechanical_silver',
      initialPos: new THREE.Vector3(-0.020, 0.0042, 0.068),
      initialRot: new THREE.Euler(0, 0.88, 0),
      length: 0.130,
      radius: 0.0040,
    });

    // 7. Red Gel Rollerball Pen
    this.addPen({
      id: 'pen_gel_red',
      type: 'pen',
      initialPos: new THREE.Vector3(0.185, 0.0042, 0.075),
      initialRot: new THREE.Euler(0, -1.25, 0),
      bodyColor: this.materials.penPlasticRed,
      clipColor: this.materials.chromeClip,
      gripColor: this.materials.penRubberGrip,
      hasCap: false,
      length: 0.136,
      radius: 0.0041,
    });

    // 8. Staedtler Mars White Plastic Vinyl Eraser Block
    this.addEraser({
      id: 'eraser_mars_white',
      initialPos: new THREE.Vector3(0.045, 0.007, 0.058),
      initialRot: new THREE.Euler(0, 0.32, 0),
      size: new THREE.Vector3(0.045, 0.014, 0.022),
    });

    // 9. Stainless Steel 30cm Metric Engineer's Ruler (resting across edge)
    this.addSteelRuler({
      id: 'steel_ruler_30cm',
      initialPos: new THREE.Vector3(0.160, 0.0012, 0.125),
      initialRot: new THREE.Euler(0, -0.15, 0),
      size: new THREE.Vector3(0.240, 0.0018, 0.026),
    });

    // 10. Canary Yellow 3M Sticky Note Pad
    this.addStickyNotePad({
      id: 'sticky_note_pad',
      initialPos: new THREE.Vector3(-0.215, 0.006, 0.035),
      initialRot: new THREE.Euler(0, 0.22, 0),
      size: new THREE.Vector3(0.074, 0.012, 0.074),
    });

    // 11. Domino Marker Run (6 upright domino / marker blocks near track corner that tumble!)
    const dominoColors = [
      this.materials.dominoTeal,
      this.materials.dominoCoral,
      this.materials.dominoAmber,
      this.materials.dominoTeal,
      this.materials.dominoCoral,
      this.materials.dominoAmber,
    ];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 5) * 0.45 - 0.22;
      const x = 0.280 + Math.sin(angle) * 0.035 + i * 0.016;
      const z = 0.045 + Math.cos(angle) * 0.045 + (i % 2) * 0.006;
      this.addDomino({
        id: `domino_marker_${i}`,
        initialPos: new THREE.Vector3(x, 0.015, z),
        initialRot: new THREE.Euler(0, angle * 1.5, 0),
        size: new THREE.Vector3(0.012, 0.030, 0.006),
        mat: dominoColors[i],
      });
    }
  }

  addPen(config) {
    const group = new THREE.Group();
    group.name = config.id;

    // Cylindrical barrel
    const barrelLen = config.length * 0.72;
    const barrelGeo = new THREE.CylinderGeometry(
      config.radius,
      config.radius * 0.95,
      barrelLen,
      16
    );
    barrelGeo.rotateZ(Math.PI / 2);
    const barrelMesh = new THREE.Mesh(barrelGeo, config.bodyColor);
    barrelMesh.castShadow = true;
    barrelMesh.receiveShadow = true;
    group.add(barrelMesh);

    // Front rubber grip
    const gripLen = config.length * 0.22;
    const gripGeo = new THREE.CylinderGeometry(
      config.radius * 1.05,
      config.radius * 0.85,
      gripLen,
      16
    );
    gripGeo.rotateZ(Math.PI / 2);
    const gripMesh = new THREE.Mesh(gripGeo, config.gripColor);
    gripMesh.position.x = -barrelLen * 0.5 - gripLen * 0.5;
    gripMesh.castShadow = true;
    group.add(gripMesh);

    // Metal conical tip & ballpoint nib
    const tipLen = 0.009;
    const tipGeo = new THREE.ConeGeometry(config.radius * 0.75, tipLen, 12);
    tipGeo.rotateZ(Math.PI / 2);
    const tipMesh = new THREE.Mesh(tipGeo, this.materials.chromeClip);
    tipMesh.position.x = -barrelLen * 0.5 - gripLen - tipLen * 0.5;
    group.add(tipMesh);

    // Pocket clip & rear push-button cap
    const clipMesh = new THREE.Mesh(
      new THREE.BoxGeometry(config.length * 0.28, config.radius * 0.35, config.radius * 0.45),
      config.clipColor
    );
    clipMesh.position.set(barrelLen * 0.35, config.radius * 1.25, 0);
    group.add(clipMesh);

    const buttonMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(config.radius * 0.72, config.radius * 0.72, 0.008, 12),
      config.clipColor
    );
    buttonMesh.rotateZ(Math.PI / 2);
    buttonMesh.position.x = barrelLen * 0.5 + 0.004;
    group.add(buttonMesh);

    this.registerProp(group, config, {
      mass: 0.012,
      radius: config.radius,
      length: config.length,
      isCylinder: true,
    });
  }

  addHighlighter(config) {
    const group = new THREE.Group();
    group.name = config.id;

    // Oval flat barrel
    const bodyLen = config.length * 0.78;
    const bodyGeo = new THREE.CylinderGeometry(
      config.radius,
      config.radius * 0.88,
      bodyLen,
      16
    );
    bodyGeo.rotateZ(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, config.colorMat);
    bodyMesh.scale.set(1.0, 0.65, 1.25);
    bodyMesh.castShadow = true;
    group.add(bodyMesh);

    // Dark grey grip band
    const bandMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(config.radius * 1.02, config.radius * 1.02, 0.012, 16),
      this.materials.penPlasticBlack
    );
    bandMesh.rotateZ(Math.PI / 2);
    bandMesh.position.x = -bodyLen * 0.32;
    bandMesh.scale.set(1.0, 0.68, 1.28);
    group.add(bandMesh);

    // Translucent highlighter cap snapped on back
    const capLen = config.length * 0.32;
    const capMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(config.radius * 1.08, config.radius * 1.02, capLen, 16),
      config.colorMat
    );
    capMesh.rotateZ(Math.PI / 2);
    capMesh.position.x = bodyLen * 0.5 + capLen * 0.35;
    capMesh.scale.set(1.0, 0.68, 1.30);
    group.add(capMesh);

    this.registerProp(group, config, {
      mass: 0.018,
      radius: config.radius,
      length: config.length,
      isCylinder: true,
    });
  }

  addPencil(config) {
    const group = new THREE.Group();
    group.name = config.id;

    // Hexagonal yellow wood body
    const hexLen = config.length * 0.82;
    const hexGeo = new THREE.CylinderGeometry(config.radius, config.radius, hexLen, 6);
    hexGeo.rotateZ(Math.PI / 2);
    const hexMesh = new THREE.Mesh(hexGeo, this.materials.pencilYellowHex);
    hexMesh.castShadow = true;
    group.add(hexMesh);

    // Brass ferrule ring
    const ferruleLen = 0.012;
    const ferruleGeo = new THREE.CylinderGeometry(
      config.radius * 1.02,
      config.radius * 1.02,
      ferruleLen,
      12
    );
    ferruleGeo.rotateZ(Math.PI / 2);
    const ferruleMesh = new THREE.Mesh(ferruleGeo, this.materials.brassFerrule);
    ferruleMesh.position.x = hexLen * 0.5 + ferruleLen * 0.5;
    group.add(ferruleMesh);

    // Pink rubber eraser
    const eraserLen = 0.010;
    const eraserGeo = new THREE.CylinderGeometry(
      config.radius * 0.98,
      config.radius * 0.92,
      eraserLen,
      12
    );
    eraserGeo.rotateZ(Math.PI / 2);
    const eraserMesh = new THREE.Mesh(eraserGeo, this.materials.eraserPink);
    eraserMesh.position.x = hexLen * 0.5 + ferruleLen + eraserLen * 0.5;
    group.add(eraserMesh);

    // Sharpened wood cone
    const coneLen = 0.016;
    const coneGeo = new THREE.ConeGeometry(config.radius, coneLen, 12);
    coneGeo.rotateZ(Math.PI / 2);
    const coneMesh = new THREE.Mesh(coneGeo, this.materials.pencilWoodShaved);
    coneMesh.position.x = -hexLen * 0.5 - coneLen * 0.5;
    group.add(coneMesh);

    // Sharp graphite nib
    const nibLen = 0.005;
    const nibGeo = new THREE.ConeGeometry(config.radius * 0.32, nibLen, 8);
    nibGeo.rotateZ(Math.PI / 2);
    const nibMesh = new THREE.Mesh(nibGeo, this.materials.pencilGraphite);
    nibMesh.position.x = -hexLen * 0.5 - coneLen - nibLen * 0.35;
    group.add(nibMesh);

    this.registerProp(group, config, {
      mass: 0.009,
      radius: config.radius,
      length: config.length,
      isCylinder: true,
    });
  }

  addMechanicalPencil(config) {
    const group = new THREE.Group();
    group.name = config.id;

    const bodyLen = config.length * 0.75;
    const bodyGeo = new THREE.CylinderGeometry(config.radius, config.radius, bodyLen, 14);
    bodyGeo.rotateZ(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, this.materials.chromeClip);
    bodyMesh.castShadow = true;
    group.add(bodyMesh);

    // Knurled metal grip
    const gripLen = config.length * 0.20;
    const gripGeo = new THREE.CylinderGeometry(
      config.radius * 1.04,
      config.radius * 1.02,
      gripLen,
      14
    );
    gripGeo.rotateZ(Math.PI / 2);
    const gripMesh = new THREE.Mesh(gripGeo, this.materials.steelRuler);
    gripMesh.position.x = -bodyLen * 0.5 - gripLen * 0.5;
    group.add(gripMesh);

    // Precision lead sleeve tip
    const sleeveMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0006, 0.0006, 0.006, 8),
      this.materials.steelRuler
    );
    sleeveMesh.rotateZ(Math.PI / 2);
    sleeveMesh.position.x = -bodyLen * 0.5 - gripLen - 0.003;
    group.add(sleeveMesh);

    this.registerProp(group, config, {
      mass: 0.016,
      radius: config.radius,
      length: config.length,
      isCylinder: true,
    });
  }

  addEraser(config) {
    const group = new THREE.Group();
    group.name = config.id;

    // White vinyl eraser core
    const coreMesh = new THREE.Mesh(
      new THREE.BoxGeometry(config.size.x, config.size.y, config.size.z),
      this.materials.eraserWhiteVinyl
    );
    coreMesh.castShadow = true;
    group.add(coreMesh);

    // Blue sliding paper sleeve wrapper
    const sleeveMesh = new THREE.Mesh(
      new THREE.BoxGeometry(config.size.x * 0.62, config.size.y * 1.04, config.size.z * 1.04),
      this.materials.eraserBlueSleeve
    );
    sleeveMesh.position.x = -config.size.x * 0.12;
    group.add(sleeveMesh);

    this.registerProp(group, config, {
      mass: 0.024,
      size: config.size,
      isBox: true,
    });
  }

  addSteelRuler(config) {
    const group = new THREE.Group();
    group.name = config.id;

    const rulerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(config.size.x, config.size.y, config.size.z),
      this.materials.steelRuler
    );
    rulerMesh.castShadow = true;
    group.add(rulerMesh);

    this.registerProp(group, config, {
      mass: 0.045,
      size: config.size,
      isBox: true,
    });
  }

  addStickyNotePad(config) {
    const group = new THREE.Group();
    group.name = config.id;

    const padMesh = new THREE.Mesh(
      new THREE.BoxGeometry(config.size.x, config.size.y, config.size.z),
      this.materials.stickyNoteCanary
    );
    padMesh.castShadow = true;
    group.add(padMesh);

    this.registerProp(group, config, {
      mass: 0.038,
      size: config.size,
      isBox: true,
    });
  }

  addDomino(config) {
    const group = new THREE.Group();
    group.name = config.id;

    const dominoMesh = new THREE.Mesh(
      new THREE.BoxGeometry(config.size.x, config.size.y, config.size.z),
      config.mat
    );
    dominoMesh.castShadow = true;
    group.add(dominoMesh);

    this.registerProp(group, config, {
      mass: 0.010,
      size: config.size,
      isBox: true,
      isDomino: true,
    });
  }

  registerProp(group, config, physicsMeta) {
    group.position.copy(config.initialPos);
    group.rotation.copy(config.initialRot);

    this.propsGroup.add(group);

    const item = {
      id: config.id,
      group,
      initialPos: config.initialPos.clone(),
      initialRot: config.initialRot.clone(),
      initialQuat: group.quaternion.clone(),
      velocity: new THREE.Vector3(0, 0, 0),
      angularVelocity: new THREE.Vector3(0, 0, 0),
      quaternion: group.quaternion.clone(),
      isResting: true,
      physicsMeta,
      lastImpactTime: 0,
    };

    this.items.push(item);
  }

  /**
   * Applies an impulse and angular tumble to a prop (e.g. from kart impact or user nudge).
   */
  impulseProp(item, linearImpulse, angularImpulse) {
    item.isResting = false;
    item.velocity.add(linearImpulse);
    item.angularVelocity.add(angularImpulse);

    if (!item.wasToppled) {
      item.wasToppled = true;
      if (this.onPropTopple) {
        this.onPropTopple(item.id);
      }
    }

    const now = performance.now();
    if (now - item.lastImpactTime > 85) {
      item.lastImpactTime = now;
      if (this.audioSynth && this.audioSynth.playPropClatterSound) {
        const speed = linearImpulse.length();
        this.audioSynth.playPropClatterSound(speed, item.physicsMeta.isBox ? 'tap' : 'pen_roll');
      }
    }
  }

  /**
   * Nudges / topples all desk props (triggered via 'O' key or "Scatter Props" button).
   */
  scatterAllProps() {
    for (const item of this.items) {
      const dirX = (Math.random() - 0.5) * 0.18;
      const dirZ = (Math.random() - 0.5) * 0.18;
      const dirY = 0.04 + Math.random() * 0.08;
      const rotX = (Math.random() - 0.5) * 22.0;
      const rotY = (Math.random() - 0.5) * 28.0;
      const rotZ = (Math.random() - 0.5) * 22.0;

      this.impulseProp(
        item,
        new THREE.Vector3(dirX, dirY, dirZ),
        new THREE.Vector3(rotX, rotY, rotZ)
      );
    }
  }

  /**
   * Resets all falling props back to their pristine initial positions (via 'R' key or HUD button).
   */
  resetAllProps() {
    for (const item of this.items) {
      item.group.position.copy(item.initialPos);
      item.group.quaternion.copy(item.initialQuat);
      item.velocity.set(0, 0, 0);
      item.angularVelocity.set(0, 0, 0);
      item.isResting = true;
      item.wasToppled = false;
    }
    if (this.audioSynth && this.audioSynth.playPropClatterSound) {
      this.audioSynth.playPropClatterSound(0.25, 'reset');
    }
  }

  /**
   * 60FPS update loop: evaluates kart collisions and simulates micro-physics
   * (gravity, air drag, rolling friction, desk edges, and floor carpet landing).
   */
  update(dt, kartState) {
    const clampedDt = Math.min(dt, 0.05);

    // 1. Evaluate Kart-to-Prop collisions
    const kartPos = kartState && (kartState.position || kartState.pos);
    if (kartPos) {
      const kartSpeed = Math.abs(kartState.speed || 0.0);
      const kartForward = kartState.tangent || this.tempVec2.set(0, 0, 1);

      for (const item of this.items) {
        const propPos = item.group.position;
        const dx = propPos.x - kartPos.x;
        const dy = propPos.y - kartPos.y;
        const dz = propPos.z - kartPos.z;
        const distSq = dx * dx + dy * dy + dz * dz;

        // Collision threshold: 1:87 micro kart radius ~0.014m + prop radius ~0.010m = ~0.024m
        const colRadius = item.physicsMeta.isCylinder
          ? item.physicsMeta.length * 0.45
          : 0.030;
        const thresholdSq = colRadius * colRadius;

        if (distSq < thresholdSq && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const normX = dx / dist;
          const normZ = dz / dist;

          // Impact force scales with kart velocity
          const impactSpeed = Math.max(0.04, kartSpeed * 1.85);
          const pushX = normX * impactSpeed * 0.85 + kartForward.x * kartSpeed * 0.95;
          const pushZ = normZ * impactSpeed * 0.85 + kartForward.z * kartSpeed * 0.95;
          const pushY = 0.025 + Math.random() * 0.045 * impactSpeed;

          const tumbleX = (Math.random() - 0.5) * 24.0 * impactSpeed;
          const tumbleY = (normX * 16.0 - normZ * 8.0) * impactSpeed;
          const tumbleZ = (Math.random() - 0.5) * 24.0 * impactSpeed;

          this.impulseProp(
            item,
            new THREE.Vector3(pushX, pushY, pushZ),
            new THREE.Vector3(tumbleX, tumbleY, tumbleZ)
          );
        }
      }
    }

    // 2. Step physics simulation for all active props
    for (const item of this.items) {
      if (item.isResting) continue;

      // Apply Gravity
      item.velocity.y -= 9.81 * clampedDt;

      // Air resistance damping
      item.velocity.x *= Math.max(0.65, 1.0 - 1.8 * clampedDt);
      item.velocity.z *= Math.max(0.65, 1.0 - 1.8 * clampedDt);
      item.angularVelocity.multiplyScalar(Math.max(0.65, 1.0 - 2.8 * clampedDt));

      // Advance position & rotation
      item.group.position.x += item.velocity.x * clampedDt;
      item.group.position.y += item.velocity.y * clampedDt;
      item.group.position.z += item.velocity.z * clampedDt;

      // Angular rotation integration
      const rotAngle = item.angularVelocity.length() * clampedDt;
      if (rotAngle > 1e-4) {
        this.tempVec.copy(item.angularVelocity).normalize();
        this.tempQuat.setFromAxisAngle(this.tempVec, rotAngle);
        item.group.quaternion.multiply(this.tempQuat);
      }

      // 3. Collision with surfaces (Tabletop vs Floor Carpet)
      const p = item.group.position;
      const onDesk =
        p.x >= this.deskBounds.minX &&
        p.x <= this.deskBounds.maxX &&
        p.z >= this.deskBounds.minZ &&
        p.z <= this.deskBounds.maxZ;

      const surfaceY = onDesk ? this.deskBounds.tableY : this.deskBounds.floorY;
      const radiusOffset = item.physicsMeta.radius || 0.005;

      if (p.y <= surfaceY + radiusOffset) {
        p.y = surfaceY + radiusOffset;

        // Bounce restitution & contact friction
        if (item.velocity.y < -0.02) {
          item.velocity.y = -item.velocity.y * 0.38;
          // Friction scrub
          item.velocity.x *= 0.72;
          item.velocity.z *= 0.72;

          // Sound trigger on noticeable bounce
          if (
            Math.abs(item.velocity.y) > 0.06 &&
            this.audioSynth &&
            this.audioSynth.playPropClatterSound
          ) {
            this.audioSynth.playPropClatterSound(
              Math.abs(item.velocity.y) * 2.2,
              item.physicsMeta.isBox ? 'tap' : 'pen_roll'
            );
          }
        } else {
          item.velocity.y = 0.0;
          // Ground rolling friction
          item.velocity.x *= Math.max(0.35, 1.0 - 8.5 * clampedDt);
          item.velocity.z *= Math.max(0.35, 1.0 - 8.5 * clampedDt);
          item.angularVelocity.multiplyScalar(Math.max(0.35, 1.0 - 12.0 * clampedDt));
        }

        // Settling threshold
        if (
          Math.abs(item.velocity.y) < 0.005 &&
          item.velocity.lengthSq() < 0.0001 &&
          item.angularVelocity.lengthSq() < 0.01
        ) {
          item.velocity.set(0, 0, 0);
          item.angularVelocity.set(0, 0, 0);
          item.isResting = true;
        }
      }
    }
  }
}

export function createFallingPropsManager(options = {}, scene = null) {
  return new FallingPropsManager(scene, options);
}
