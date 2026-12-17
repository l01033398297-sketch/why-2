import * as THREE from 'three';

/**
 * Generates weathered gothic stone masonry albedo + bump CanvasTextures (zero external URLs).
 */
export function createGothicStoneTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Dark mortar base
  cCtx.fillStyle = '#12151a';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1c1c1c';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  let seed = 1962;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = (r % 2) * (size / (cols * 2));
    const y = r * rowH;

    for (let c = -1; c <= cols; c++) {
      const colW = size / cols;
      const x = c * colW + offset;
      const pad = 4;
      const shade = 34 + Math.floor(rand() * 24);
      const blueTint = 6 + Math.floor(rand() * 8);

      // Stone block fill with weathered charcoal-slate gothic palette
      cCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + blueTint})`;
      cCtx.fillRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);

      // Subtle hand-inked gothic crosshatching on blocks
      cCtx.strokeStyle = 'rgba(8, 10, 14, 0.45)';
      cCtx.lineWidth = 1.5;
      cCtx.strokeRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);

      for (let s = 0; s < 5; s++) {
        const sx = x + pad + rand() * (colW - pad * 2 - 14);
        const sy = y + pad + rand() * (rowH - pad * 2);
        cCtx.beginPath();
        cCtx.moveTo(sx, sy);
        cCtx.lineTo(sx + 8 + rand() * 14, sy + (rand() - 0.5) * 4);
        cCtx.stroke();
      }

      // Matching bump elevation
      const bVal = 135 + Math.floor(rand() * 75);
      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.fillRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);
    }
  }

  // Add subtle damp vertical grime streaks
  const grimeGrad = cCtx.createLinearGradient(0, 0, 0, size);
  grimeGrad.addColorStop(0, 'rgba(6, 8, 11, 0.32)');
  grimeGrad.addColorStop(0.5, 'rgba(18, 22, 28, 0.04)');
  grimeGrad.addColorStop(1, 'rgba(4, 6, 9, 0.48)');
  cCtx.fillStyle = grimeGrad;
  cCtx.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.4, 3.6);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.4, 3.6);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates a soft radial wisp texture for sea fog, dust motes, and light halos.
 */
export function createSoftGlowTexture(
  innerColor = 'rgba(255, 255, 255, 1)',
  midColor = 'rgba(210, 225, 240, 0.35)',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    2,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.38, midColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a soft dark grounding contact shadow texture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Composite multi-part wrought-iron prison cell bars (vertical rods, crossbars, riveted collars).
 */
export function buildPrisonBarsGroup(): THREE.Group {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262a30,
    roughness: 0.42,
    metalness: 0.82,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x42362d,
    roughness: 0.76,
    metalness: 0.45,
  });

  const barGeo = new THREE.CylinderGeometry(0.055, 0.058, 9.2, 10);
  const collarGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.14, 10);

  const barPositionsX = [-2.65, -2.05, -1.45, 1.85, 2.45];
  for (const x of barPositionsX) {
    const bar = new THREE.Mesh(barGeo, ironMat);
    bar.position.set(x, 0, 0);
    group.add(bar);

    for (const cy of [-2.4, 0.2, 2.6]) {
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.position.set(x, cy, 0);
      group.add(collar);
    }
  }

  // Horizontal wrought-iron crossbeams with bolt rivets
  const beamGeo = new THREE.BoxGeometry(6.2, 0.14, 0.14);
  const boltGeo = new THREE.SphereGeometry(0.04, 8, 8);
  for (const y of [-2.4, 2.6]) {
    const beam = new THREE.Mesh(beamGeo, collarMat);
    beam.position.set(0, y, -0.02);
    group.add(beam);

    for (const x of barPositionsX) {
      const bolt = new THREE.Mesh(boltGeo, ironMat);
      bolt.position.set(x, y, 0.06);
      group.add(bolt);
    }
  }

  return group;
}

/**
 * Generates a soft vertical gradient texture so searchlight and flashlight cones
 * fade smoothly along their length without harsh geometric edges.
 */
export function createVolumetricBeamTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255, 250, 232, 0.92)');
  grad.addColorStop(0.22, 'rgba(224, 240, 255, 0.52)');
  grad.addColorStop(0.65, 'rgba(185, 215, 240, 0.16)');
  grad.addColorStop(1, 'rgba(160, 200, 230, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a moody gothic ink-and-foam dark sea CanvasTexture for the 3D animated wave surface.
 */
export function createGothicOceanTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07141e';
  ctx.fillRect(0, 0, size, size);

  let seed = 8842;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle dark slate swells & hand-inked wave crest strokes
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 26 + rand() * 72;
    const isFoam = rand() > 0.72;
    ctx.strokeStyle = isFoam
      ? `rgba(145, 185, 204, ${(0.08 + rand() * 0.14).toFixed(2)})`
      : `rgba(18, 44, 62, ${(0.25 + rand() * 0.3).toFixed(2)})`;
    ctx.lineWidth = isFoam ? 1.5 : 4;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x, y - 5 - rand() * 5, x + w / 2, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Composite multi-part 3D Alcatraz rocky island + gothic lighthouse tower + rotating searchlight rig.
 */
export function buildAlcatrazLighthouseGroup(): {
  group: THREE.Group;
  beamPivot: THREE.Group;
  beamMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x11161d,
    roughness: 0.94,
    metalness: 0.05,
  });
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x222831,
    roughness: 0.82,
    metalness: 0.1,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x151920,
    roughness: 0.38,
    metalness: 0.85,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfff2ba,
    emissiveIntensity: 3.8,
    roughness: 0.18,
    metalness: 0.1,
  });

  // 1. Primary silhouette: craggy island rock base (multiple overlapping boulders)
  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), rockMat);
  mainRock.scale.set(2.1, 0.58, 1.15);
  mainRock.position.set(0, -0.5, 0);
  group.add(mainRock);

  const sideRockL = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), rockMat);
  sideRockL.scale.set(1.5, 0.65, 1.0);
  sideRockL.position.set(-2.2, -0.65, 0.25);
  group.add(sideRockL);

  const sideRockR = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 1), rockMat);
  sideRockR.scale.set(1.3, 0.5, 0.9);
  sideRockR.position.set(2.1, -0.75, -0.2);
  group.add(sideRockR);

  // Cellblock silhouette block beside lighthouse
  const cellblock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.9), towerMat);
  cellblock.position.set(-1.35, 0.35, -0.1);
  group.add(cellblock);

  // 2. Secondary read: tapered stone lighthouse tower + gallery deck
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.48, 2.7, 10),
    towerMat,
  );
  tower.position.set(0.45, 1.4, 0);
  group.add(tower);

  const gallery = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.36, 0.16, 12),
    ironMat,
  );
  gallery.position.set(0.45, 2.78, 0);
  group.add(gallery);

  // 3. Accent detail: glowing lantern lens + pointed spire roof
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10),
    beaconMat,
  );
  lantern.position.set(0.45, 3.04, 0);
  group.add(lantern);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.52, 10), ironMat);
  roof.position.set(0.45, 3.46, 0);
  group.add(roof);

  // Rotating volumetric searchlight cone originating from lantern center with soft length fade
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0.45, 3.04, 0);

  const beamGeo = new THREE.ConeGeometry(2.5, 16.0, 28, 1, true);
  // Shift cone so apex is at (0,0,0) and opens toward +Z
  beamGeo.translate(0, -8.0, 0);
  beamGeo.rotateX(Math.PI / 2);

  const beamTex = createVolumetricBeamTexture();
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: 0xe6f2ff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamPivot.add(beamMesh);
  group.add(beamPivot);

  return { group, beamPivot, beamMesh, beaconMat };
}

/**
 * Composite multi-part jagged stone vent tunnel depth rings for Scene 4 parallax.
 */
export function buildVentTunnelGroup(
  stoneMap: THREE.CanvasTexture,
  stoneBump: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();
  const tunnelMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.08,
    color: 0x808793,
    roughness: 0.92,
    metalness: 0.05,
  });

  // Layered octagonal-ish jagged stone frame segments at different Z depths
  const ringDepths = [-2.4, -1.5, -0.7, 0.65];
  ringDepths.forEach((z, idx) => {
    const radius = 2.05 + idx * 0.28;
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.52, 7, 10),
      tunnelMat,
    );
    torus.position.set(0.35, 0.25, z);
    torus.rotation.z = idx * 0.35;
    torus.scale.set(0.82, 1.32, 0.75);
    group.add(torus);
  });

  return group;
}
