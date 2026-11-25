import * as THREE from 'three';

function mat(color, roughness = 0.8, metalness = 0.0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(group, size, position, color, roughness = 0.8, rotationY = 0, metalness = 0.0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat(color, roughness, metalness));
  mesh.position.set(...position);
  mesh.rotation.y = rotationY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function softBox(group, size, position, color, radius = 0.03, roughness = 0.92) {
  const root = new THREE.Group();
  root.position.set(...position);
  const body = new THREE.Mesh(new THREE.BoxGeometry(...size), mat(color, roughness));
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);
  const r = Math.min(radius, Math.min(size[0], size[1], size[2]) * 0.45);
  const sphereGeo = new THREE.SphereGeometry(r, 12, 8);
  const sphereMat = mat(color, roughness);
  const sx = Math.max(0, size[0] * 0.5 - r);
  const sz = Math.max(0, size[2] * 0.5 - r);
  for (const x of [-sx, sx]) {
    for (const z of [-sz, sz]) {
      const corner = new THREE.Mesh(sphereGeo, sphereMat);
      corner.position.set(x, 0, z);
      corner.scale.y = Math.max(0.55, size[1] / (r * 2));
      corner.castShadow = true;
      corner.receiveShadow = true;
      root.add(corner);
    }
  }
  group.add(root);
  return root;
}

function cylinder(group, radius, height, position, color, segments = 20, roughness = 0.74, metalness = 0.0) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, segments),
    mat(color, roughness, metalness)
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addRoomShell(root, width, depth, wallColor, floorColor) {
  const floor = box(root, [width, 0.025, depth], [0, -0.0125, 0], floorColor, 0.9);
  floor.receiveShadow = true;
  const wall = mat(wallColor, 0.94);

  const back = new THREE.Mesh(new THREE.BoxGeometry(width, 0.54, 0.025), wall);
  back.position.set(0, 0.27, -depth * 0.5);
  back.receiveShadow = true;
  root.add(back);

  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.54, depth), wall);
    panel.position.set(side * width * 0.5, 0.27, 0);
    panel.receiveShadow = true;
    root.add(panel);
  }

  return floor;
}

function addWarmCoolLights(root, warmPosition, coolPosition) {
  const warm = new THREE.PointLight(0xffc26b, 1.3, 2.2, 2.0);
  warm.position.set(...warmPosition);
  warm.castShadow = true;
  warm.shadow.mapSize.set(512, 512);
  root.add(warm);

  const cool = new THREE.PointLight(0x9fc7ff, 0.45, 2.4, 2.0);
  cool.position.set(...coolPosition);
  root.add(cool);
}

function makePhysicsManifest(width, depth, start, objects) {
  return {
    world_bounds_m: { width, depth, floor_y: 0.0 },
    start_finish_xyz: start,
    desk_objects: objects,
  };
}

function livingRoomBuilder() {
  const root = new THREE.Group();
  root.name = 'IndoorLivingRoomWorld';
  addRoomShell(root, 1.75, 1.15, 0x9b8f84, 0x6f513b);

  // Woven patterned area rug + herringbone planks feel
  const rug = box(root, [0.84, 0.006, 0.54], [0.02, 0.003, 0.17], 0x3f566b, 0.98);
  rug.receiveShadow = true;
  box(root, [0.76, 0.007, 0.46], [0.02, 0.0035, 0.17], 0x526b80, 0.98);

  // Plush Sectional Sofa with stitched pillows
  const sofa = new THREE.Group();
  sofa.position.set(0.03, 0, -0.26);
  box(sofa, [0.80, 0.11, 0.28], [0, 0.055, 0], 0x553b31, 0.86);
  softBox(sofa, [0.78, 0.10, 0.25], [0, 0.14, 0.0], 0x8b6b59, 0.045);
  box(sofa, [0.81, 0.30, 0.055], [0, 0.24, -0.115], 0x67493e, 0.88);
  for (const x of [-0.25, -0.08, 0.09, 0.26]) {
    softBox(sofa, [0.14, 0.06, 0.12], [x, 0.185, 0.035], 0xd2bca8, 0.026);
  }
  root.add(sofa);

  // Detailed Walnut Coffee Table + Glass Coaster strip + Remote + Gamepad + Candle
  box(root, [0.54, 0.045, 0.27], [0.02, 0.10, 0.05], 0x68432b, 0.65);
  box(root, [0.22, 0.004, 0.14], [0.18, 0.125, 0.05], 0x7cb7c9, 0.12, 0, 0.18); // Glass coffee table tray
  for (const x of [-0.22, 0.22]) {
    for (const z of [-0.09, 0.09]) {
      cylinder(root, 0.016, 0.095, [0.02 + x, 0.048, 0.05 + z], 0x3e2a1d, 14);
    }
  }
  // Coffee table props: TV remote, gamepad, candle
  box(root, [0.09, 0.012, 0.028], [-0.14, 0.13, 0.04], 0x1e2126, 0.4, 0.22);
  box(root, [0.065, 0.016, 0.045], [-0.03, 0.132, 0.08], 0x2a313c, 0.35, -0.15);
  cylinder(root, 0.016, 0.028, [0.08, 0.136, -0.02], 0xf59e0b, 16, 0.2);

  // Throw pillow + toy truck prop
  const throwPillow = softBox(root, [0.16, 0.065, 0.12], [-0.34, 0.04, 0.08], 0xd6b89f, 0.028);
  throwPillow.rotation.z = 0.12;
  box(root, [0.12, 0.035, 0.08], [0.42, 0.018, 0.31], 0x4c91d8, 0.55, -0.18);

  // TV Console + Glowing UHD Screen
  box(root, [0.72, 0.10, 0.085], [-0.35, 0.05, 0.46], 0x382d25, 0.74);
  box(root, [0.60, 0.32, 0.025], [-0.35, 0.30, 0.45], 0x14171c, 0.32, 0);
  const screenGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.26),
    new THREE.MeshBasicMaterial({ color: 0x2d74c8, toneMapped: false })
  );
  screenGlow.position.set(-0.35, 0.31, 0.436);
  root.add(screenGlow);

  // Brass Floor Lamp & Side Table
  box(root, [0.14, 0.12, 0.14], [0.60, 0.06, -0.24], 0x5b4436, 0.76);
  cylinder(root, 0.014, 0.22, [0.60, 0.22, -0.24], 0xe8c67a, 16, 0.28, 0.75);
  softBox(root, [0.085, 0.04, 0.08], [0.60, 0.34, -0.24], 0xffd284, 0.016, 0.55);

  addWarmCoolLights(root, [0.60, 0.36, -0.22], [-0.45, 0.42, 0.32]);

  return {
    root,
    physicsManifest: makePhysicsManifest(1.75, 1.15, [0.62, 0.018, 0.34], [
      { id: 'sofa', center_xyz: [0.03, 0, -0.26], dimensions_wdh: [0.80, 0.28, 0.29] },
      { id: 'coffee_table', center_xyz: [0.02, 0, 0.05], dimensions_wdh: [0.54, 0.27, 0.15] },
      { id: 'tv_console', center_xyz: [-0.35, 0, 0.46], dimensions_wdh: [0.72, 0.085, 0.10] },
      { id: 'side_table', center_xyz: [0.60, 0, -0.24], dimensions_wdh: [0.14, 0.14, 0.12] },
    ]),
  };
}

function kitchenBuilder() {
  const root = new THREE.Group();
  root.name = 'IndoorKitchenWorld';
  addRoomShell(root, 1.65, 1.12, 0x8b8d86, 0xa2a19b);

  // Checkerboard glossy porcelain kitchen tiles
  for (let x = -0.66; x <= 0.66; x += 0.22) {
    for (let z = -0.44; z <= 0.44; z += 0.22) {
      const idx = Math.round((x + 0.66) / 0.22) + Math.round((z + 0.44) / 0.22);
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.214, 0.001, 0.214),
        mat(idx % 2 === 0 ? 0xd9dbd5 : 0xbcc0ba, 0.22, 0.08)
      );
      tile.position.set(x, 0.001, z);
      tile.receiveShadow = true;
      root.add(tile);
    }
  }

  // Kitchen Counter Run + Stainless Steel Prep Panel + Island
  box(root, [0.25, 0.16, 0.78], [0.56, 0.08, 0.02], 0x62564b, 0.72);
  box(root, [0.25, 0.025, 0.78], [0.56, 0.175, 0.02], 0xe8e0d3, 0.45);
  box(root, [0.18, 0.004, 0.26], [0.56, 0.189, -0.10], 0x8a95a2, 0.28, 0, 0.78); // Stainless prep sheet

  box(root, [0.54, 0.12, 0.25], [-0.02, 0.06, -0.10], 0x5f5247, 0.72);
  box(root, [0.54, 0.025, 0.25], [-0.02, 0.132, -0.10], 0xe8e0d3, 0.5);

  // Colorful kitchen mugs & spice jars
  for (const [x, z, c] of [[-0.18, -0.10, 0xd34f42], [0.06, -0.10, 0x4b89c7], [0.56, -0.24, 0xf0b64a], [0.56, 0.20, 0x34d399]]) {
    cylinder(root, 0.022, 0.032, [x, 0.156, z], c, 18);
  }

  // Dining Table & 4 Chair Frames forming the Kitchen Chair Slalom
  box(root, [0.44, 0.055, 0.26], [-0.30, 0.105, 0.30], 0x805a3c, 0.72);
  for (const x of [-0.46, -0.14]) {
    box(root, [0.075, 0.09, 0.075], [x, 0.045, 0.30], 0x523a2b, 0.76);
  }
  for (const [cx, cz] of [[-0.44, 0.44], [-0.16, 0.44], [0.14, 0.44], [0.38, 0.43]]) {
    box(root, [0.02, 0.11, 0.02], [cx, 0.055, cz + 0.04], 0x4b3324, 0.74);
  }

  // Stainless Refrigerator landmark
  box(root, [0.22, 0.40, 0.20], [-0.58, 0.20, -0.34], 0xc8ccd0, 0.24, 0.0, 0.72);
  box(root, [0.22, 0.04, 0.20], [-0.58, 0.42, -0.34], 0x9ea19f, 0.4);

  addWarmCoolLights(root, [0.35, 0.34, 0.22], [-0.42, 0.38, -0.18]);

  return {
    root,
    physicsManifest: makePhysicsManifest(1.65, 1.12, [0.55, 0.02, 0.35], [
      { id: 'counter_run', center_xyz: [0.56, 0, 0.02], dimensions_wdh: [0.25, 0.78, 0.19] },
      { id: 'kitchen_island', center_xyz: [-0.02, 0, -0.10], dimensions_wdh: [0.54, 0.25, 0.15] },
      { id: 'dining_table', center_xyz: [-0.30, 0, 0.30], dimensions_wdh: [0.44, 0.26, 0.16] },
      { id: 'fridge', center_xyz: [-0.58, 0, -0.34], dimensions_wdh: [0.22, 0.20, 0.40] },
    ]),
  };
}

function wholeHouseBuilder() {
  const root = new THREE.Group();
  root.name = 'IndoorWholeHouseWorld';
  addRoomShell(root, 2.5, 1.45, 0x8e8277, 0x765c47);

  // 1. Bedroom Wing
  box(root, [0.60, 0.07, 0.36], [-0.68, 0.035, -0.28], 0x4d3a2f, 0.84);
  box(root, [0.56, 0.07, 0.32], [-0.68, 0.11, -0.28], 0xd8d1c8, 0.92);
  softBox(root, [0.16, 0.05, 0.10], [-0.81, 0.15, -0.35], 0xf4eee6, 0.024, 0.95);
  softBox(root, [0.16, 0.05, 0.10], [-0.58, 0.15, -0.35], 0xf4eee6, 0.024, 0.95);

  // 2. Living Room Wing + Sectional Sofa + Walnut Coffee Table
  softBox(root, [0.64, 0.20, 0.25], [0.20, 0.10, -0.30], 0x866b59, 0.045, 0.88);
  box(root, [0.46, 0.055, 0.23], [0.20, 0.09, -0.02], 0x704c33, 0.78);
  box(root, [0.64, 0.12, 0.07], [0.58, 0.06, 0.34], 0x3c3028, 0.80);

  // 3. Kitchen Wing + Tile Zone + Counter & Island
  for (let x = 0.54; x <= 1.08; x += 0.18) {
    for (let z = -0.36; z <= 0.36; z += 0.18) {
      const idx = Math.round((x - 0.54) / 0.18) + Math.round((z + 0.36) / 0.18);
      box(root, [0.175, 0.002, 0.175], [x, 0.001, z], idx % 2 === 0 ? 0xd8dad4 : 0xb9bdb8, 0.24);
    }
  }
  box(root, [0.24, 0.16, 0.62], [0.88, 0.08, -0.03], 0x62564b, 0.73);
  box(root, [0.24, 0.025, 0.62], [0.88, 0.175, -0.03], 0xe7dfd0, 0.55);
  box(root, [0.42, 0.12, 0.20], [0.38, 0.07, 0.30], 0x5f5247, 0.72);

  // 4. Hallway Carpet Runner & Archway Dividers
  box(root, [0.045, 0.34, 0.09], [-0.15, 0.17, -0.30], 0x4e4137, 0.80);
  box(root, [0.52, 0.006, 0.30], [-0.65, 0.003, 0.17], 0x3d5366, 0.98);
  box(root, [0.56, 0.006, 0.30], [0.00, 0.003, 0.17], 0x4d6273, 0.98);

  // Toy clutter
  for (const [pos, size, color, rot] of [
    [[-0.96, 0.018, 0.28], [0.10, 0.036, 0.08], 0xd94f4f, 0.16],
    [[-0.30, 0.018, 0.34], [0.08, 0.036, 0.08], 0xf0b84f, -0.1],
    [[0.52, 0.018, 0.36], [0.10, 0.036, 0.07], 0x53b37a, 0.14],
  ]) {
    box(root, size, pos, color, 0.58, rot);
  }

  addWarmCoolLights(root, [0.88, 0.36, 0.20], [-0.72, 0.42, 0.28]);

  return {
    root,
    physicsManifest: makePhysicsManifest(2.5, 1.45, [0.92, 0.02, 0.42], [
      { id: 'bed', center_xyz: [-0.68, 0, -0.28], dimensions_wdh: [0.60, 0.36, 0.145] },
      { id: 'sofa', center_xyz: [0.20, 0, -0.30], dimensions_wdh: [0.64, 0.25, 0.20] },
      { id: 'coffee_table', center_xyz: [0.20, 0, -0.02], dimensions_wdh: [0.46, 0.23, 0.15] },
      { id: 'kitchen_counter', center_xyz: [0.88, 0, -0.03], dimensions_wdh: [0.24, 0.62, 0.19] },
      { id: 'kitchen_island', center_xyz: [0.38, 0, 0.30], dimensions_wdh: [0.42, 0.20, 0.15] },
    ]),
  };
}

export function buildLivingRoomWorld({ settings } = {}) {
  return livingRoomBuilder(settings);
}

export function buildKitchenWorld({ settings } = {}) {
  return kitchenBuilder(settings);
}

export function buildWholeHouseWorld({ settings } = {}) {
  return wholeHouseBuilder(settings);
}
