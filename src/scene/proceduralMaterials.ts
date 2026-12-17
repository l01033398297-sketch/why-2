import * as THREE from 'three';

/**
 * Generates weathered gothic slate masonry albedo + bump CanvasTextures (readable mid-dark tones, never crushed black).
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

  // Readable dark slate mortar base
  cCtx.fillStyle = '#191f28';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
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
      // Lifted readable slate-stone blocks (#2d3440 .. #485161) so amber sconces illuminate them richly
      const shade = 48 + Math.floor(rand() * 28);
      const blueTint = 8 + Math.floor(rand() * 10);

      cCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + blueTint})`;
      cCtx.fillRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);

      // Thick Tim Burton hand-inked block edge & crosshatch marks
      cCtx.strokeStyle = 'rgba(10, 12, 16, 0.58)';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);

      for (let s = 0; s < 5; s++) {
        const sx = x + pad + rand() * (colW - pad * 2 - 14);
        const sy = y + pad + rand() * (rowH - pad * 2);
        cCtx.beginPath();
        cCtx.moveTo(sx, sy);
        cCtx.lineTo(sx + 8 + rand() * 14, sy + (rand() - 0.5) * 4);
        cCtx.stroke();
      }

      const bVal = 140 + Math.floor(rand() * 75);
      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.fillRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2);
    }
  }

  const grimeGrad = cCtx.createLinearGradient(0, 0, 0, size);
  grimeGrad.addColorStop(0, 'rgba(12, 16, 22, 0.22)');
  grimeGrad.addColorStop(0.5, 'rgba(30, 36, 46, 0.02)');
  grimeGrad.addColorStop(1, 'rgba(10, 14, 20, 0.30)');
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
 * Generates a soft radial wisp texture for sea fog, steam puffs, dust motes, and light halos.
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
 * Generates a soft vertical gradient texture so searchlight and flashlight cones fade naturally.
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
  grad.addColorStop(0.24, 'rgba(224, 240, 255, 0.56)');
  grad.addColorStop(0.66, 'rgba(185, 215, 240, 0.18)');
  grad.addColorStop(1, 'rgba(160, 200, 230, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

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
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a moody gothic ink-and-foam dark midnight-blue sea CanvasTexture for the 3D wave surface.
 */
export function createGothicOceanTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c2234';
  ctx.fillRect(0, 0, size, size);

  let seed = 8842;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 24 + rand() * 70;
    const isFoam = rand() > 0.68;
    ctx.strokeStyle = isFoam
      ? `rgba(175, 214, 232, ${(0.12 + rand() * 0.16).toFixed(2)})`
      : `rgba(24, 58, 84, ${(0.28 + rand() * 0.3).toFixed(2)})`;
    ctx.lineWidth = isFoam ? 1.8 : 4.2;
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
 * Procedural 2D hand-inked Don't Starve / Tim Burton style Prison Guard cutout CanvasTexture.
 */
export function createCartoonGuardTexture(): THREE.CanvasTexture {
  const w = 384;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const ink = '#101216';

  // Boots
  ctx.fillStyle = '#25272b';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(122, 434, 56, 36, 12);
  ctx.roundRect(198, 434, 62, 36, 12);
  ctx.fill();
  ctx.stroke();

  // Dark uniform trousers
  ctx.fillStyle = '#273445';
  ctx.beginPath();
  ctx.roundRect(130, 326, 46, 114, 12);
  ctx.roundRect(192, 326, 48, 114, 12);
  ctx.fill();
  ctx.stroke();

  // Guard torso coat (broad shoulders, slightly hunched Tim Burton posture)
  ctx.fillStyle = '#314257';
  ctx.beginPath();
  ctx.moveTo(116, 198);
  ctx.lineTo(256, 198);
  ctx.lineTo(246, 340);
  ctx.lineTo(124, 340);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Belt & brass buckle
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(125, 304, 120, 22);
  ctx.strokeRect(125, 304, 120, 22);
  ctx.fillStyle = '#d4a348';
  ctx.fillRect(175, 304, 24, 22);
  ctx.strokeRect(175, 304, 24, 22);

  // Brass chest star badge & tie
  ctx.fillStyle = '#1d222b';
  ctx.beginPath();
  ctx.moveTo(186, 206);
  ctx.lineTo(198, 206);
  ctx.lineTo(202, 276);
  ctx.lineTo(192, 290);
  ctx.lineTo(182, 276);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e5b94c';
  ctx.beginPath();
  ctx.arc(152, 244, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Outstretched arm holding vintage heavy flashlight pointing right
  ctx.fillStyle = '#314257';
  ctx.beginPath();
  ctx.moveTo(234, 214);
  ctx.lineTo(304, 244);
  ctx.lineTo(294, 276);
  ctx.lineTo(226, 252);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hand
  ctx.fillStyle = '#c5b8a4';
  ctx.beginPath();
  ctx.arc(305, 258, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vintage metal flashlight cylinder + bright yellow lens
  ctx.fillStyle = '#2d323a';
  ctx.beginPath();
  ctx.roundRect(298, 240, 56, 26, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe994';
  ctx.beginPath();
  ctx.ellipse(354, 253, 8, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head (weathered parchment skin matching inmate palette)
  ctx.fillStyle = '#cbbda7';
  ctx.beginPath();
  ctx.ellipse(188, 146, 54, 58, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heavy bushy brow + suspicious squinting eyes
  ctx.fillStyle = '#efe9dc';
  ctx.beginPath();
  ctx.arc(178, 142, 13, 0, Math.PI * 2);
  ctx.arc(214, 142, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(182, 142, 5, 0, Math.PI * 2);
  ctx.arc(218, 142, 5, 0, Math.PI * 2);
  ctx.fill();

  // Stern mustache & chin line
  ctx.fillStyle = '#3a322c';
  ctx.beginPath();
  ctx.moveTo(176, 174);
  ctx.quadraticCurveTo(202, 162, 224, 176);
  ctx.quadraticCurveTo(202, 184, 176, 174);
  ctx.fill();
  ctx.stroke();

  // Iconic peaked prison guard cap with brass emblem
  ctx.fillStyle = '#253345';
  ctx.beginPath();
  ctx.moveTo(126, 110);
  ctx.lineTo(140, 62);
  ctx.lineTo(246, 68);
  ctx.lineTo(250, 110);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shiny black cap visor
  ctx.fillStyle = '#14171c';
  ctx.beginPath();
  ctx.moveTo(175, 108);
  ctx.lineTo(266, 112);
  ctx.lineTo(252, 126);
  ctx.lineTo(170, 120);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass cap badge
  ctx.fillStyle = '#e5b94c';
  ctx.beginPath();
  ctx.arc(198, 86, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hand-inked hatching shading lines
  ctx.strokeStyle = 'rgba(16, 18, 22, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(132, 222 + i * 16);
    ctx.lineTo(156, 214 + i * 16);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural comic speech bubble CanvasTexture ('?' suspicious amber OR '✓' fooled emerald).
 */
export function createComicBubbleTexture(kind: 'question' | 'check'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Bubble body + tail
  ctx.fillStyle = kind === 'question' ? '#fef3c7' : '#dcfce7';
  ctx.strokeStyle = '#0e1015';
  ctx.lineWidth = 10;

  ctx.beginPath();
  ctx.roundRect(28, 24, 200, 168, 42);
  ctx.fill();
  ctx.stroke();

  // Speech pointer tail
  ctx.beginPath();
  ctx.moveTo(96, 188);
  ctx.lineTo(74, 236);
  ctx.lineTo(136, 188);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cover seam inside bubble
  ctx.fillStyle = kind === 'question' ? '#fef3c7' : '#dcfce7';
  ctx.fillRect(88, 174, 54, 20);

  if (kind === 'question') {
    ctx.font = '900 124px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#0e1015';
    ctx.lineWidth = 7;
    ctx.strokeText('?', 128, 112);
    ctx.fillText('?', 128, 112);
  } else {
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(78, 112);
    ctx.lineTo(114, 148);
    ctx.lineTo(182, 74);
    ctx.stroke();
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural hand-inked climbing inmate cutout for Beat 5 (Derinkuyu-style 30-ft pipe shaft).
 */
export function createClimbingInmateTexture(): THREE.CanvasTexture {
  const w = 384;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const ink = '#101216';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;

  // Reaching arms gripping vertical pipe
  ctx.fillStyle = '#9aa6b2';
  ctx.beginPath();
  ctx.roundRect(102, 72, 34, 138, 14);
  ctx.roundRect(244, 110, 34, 128, 14);
  ctx.fill();
  ctx.stroke();

  // Hands gripping pipe
  ctx.fillStyle = '#c8baa4';
  ctx.beginPath();
  ctx.arc(119, 68, 16, 0, Math.PI * 2);
  ctx.arc(261, 104, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Striped prison uniform torso
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(132, 186, 118, 142, 20);
  ctx.fillStyle = '#b4b8bd';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#586778';
  for (let x = 132; x < 254; x += 22) {
    ctx.fillRect(x, 182, 11, 152);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(132, 186, 118, 142, 20);
  ctx.stroke();

  // Bent scrambling legs
  ctx.fillStyle = '#7b8796';
  ctx.beginPath();
  ctx.roundRect(126, 314, 46, 118, 14);
  ctx.roundRect(204, 340, 46, 108, 14);
  ctx.fill();
  ctx.stroke();

  // Boots
  ctx.fillStyle = '#2d2b29';
  ctx.beginPath();
  ctx.roundRect(114, 418, 60, 34, 10);
  ctx.roundRect(202, 434, 60, 34, 10);
  ctx.fill();
  ctx.stroke();

  // Spiky-haired Tim Burton head looking up toward the roof!
  ctx.fillStyle = '#cbbca6';
  ctx.beginPath();
  ctx.ellipse(190, 140, 50, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spiky dark hair
  ctx.fillStyle = '#23201e';
  ctx.beginPath();
  ctx.moveTo(138, 126);
  ctx.lineTo(134, 86);
  ctx.lineTo(158, 100);
  ctx.lineTo(176, 68);
  ctx.lineTo(198, 96);
  ctx.lineTo(222, 74);
  ctx.lineTo(234, 104);
  ctx.lineTo(248, 96);
  ctx.lineTo(242, 134);
  ctx.quadraticCurveTo(190, 104, 138, 126);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wide determined eyes looking UP
  ctx.fillStyle = '#f2ede2';
  ctx.beginPath();
  ctx.arc(172, 136, 14, 0, Math.PI * 2);
  ctx.arc(210, 136, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(174, 130, 5.5, 0, Math.PI * 2);
  ctx.arc(212, 130, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Smirk
  ctx.beginPath();
  ctx.moveTo(176, 166);
  ctx.quadraticCurveTo(194, 176, 212, 162);
  ctx.stroke();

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
    color: 0x333942,
    roughness: 0.42,
    metalness: 0.8,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x524236,
    roughness: 0.75,
    metalness: 0.45,
  });

  const barGeo = new THREE.CylinderGeometry(0.052, 0.056, 9.2, 10);
  const collarGeo = new THREE.CylinderGeometry(0.086, 0.086, 0.14, 10);

  const barPositionsX = [-2.55, -1.95, -1.35, 1.85, 2.45];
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
 * Beat 1 Cracking Concrete Grille Wall Patch: splits visibly wider as spoon strikes accumulate.
 */
export function buildCrackingWallGrilleGroup(
  stoneMap: THREE.CanvasTexture,
  stoneBump: THREE.CanvasTexture,
): {
  group: THREE.Group;
  leftSlab: THREE.Mesh;
  rightSlab: THREE.Mesh;
  grilleMesh: THREE.Group;
  darkCavity: THREE.Mesh;
} {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.08,
    color: 0xc2c8d2,
    roughness: 0.9,
    metalness: 0.05,
  });
  const rustyGrilleMat = new THREE.MeshStandardMaterial({
    color: 0x4b3f36,
    roughness: 0.65,
    metalness: 0.65,
  });
  const cavityMat = new THREE.MeshBasicMaterial({ color: 0x090c11 });

  // Dark shaft cavity revealed behind the cracking wall patch
  const darkCavity = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.1), cavityMat);
  darkCavity.position.set(1.75, 0.25, -0.42);
  group.add(darkCavity);

  // Two concrete wall fracture blocks that pull apart as strikes increase
  const leftSlab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.4, 0.65), stoneMat);
  leftSlab.position.set(1.52, 0.35, -0.08);
  group.add(leftSlab);

  const rightSlab = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.4, 0.65), stoneMat);
  rightSlab.position.set(2.15, 0.2, -0.05);
  group.add(rightSlab);

  // Multi-part rusty iron vent grille loosening from the plaster
  const grilleMesh = new THREE.Group();
  grilleMesh.position.set(1.62, 0.48, 0.24);
  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.32, 0.86), rustyGrilleMat);
  grilleMesh.add(frameOuter);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.72), rustyGrilleMat);
    slat.position.set(0.02, i * 0.22, 0);
    slat.rotation.z = 0.25;
    grilleMesh.add(slat);
  }
  group.add(grilleMesh);

  return { group, leftSlab, rightSlab, grilleMesh, darkCavity };
}

/**
 * Warm glowing industrial prison wall lamp sconce (multi-part bracket + cage + emissive bulb).
 */
export function buildAmberWallSconce(): THREE.Group {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x2c3038,
    roughness: 0.48,
    metalness: 0.78,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffa94d,
    emissiveIntensity: 3.4,
    roughness: 0.2,
    metalness: 0.05,
  });

  const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), metalMat);
  backplate.rotation.x = Math.PI / 2;
  group.add(backplate);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8), metalMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, 0, 0.16);
  group.add(neck);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 12), metalMat);
  hood.position.set(0, 0.08, 0.32);
  group.add(hood);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), bulbMat);
  bulb.position.set(0, -0.04, 0.32);
  group.add(bulb);

  return group;
}

/**
 * Beat 4 Swinging Hinged Rusty 3D Vent Grille + jagged stone vent tunnel depth rings.
 */
export function buildVentTunnelGroup(
  stoneMap: THREE.CanvasTexture,
  stoneBump: THREE.CanvasTexture,
): { group: THREE.Group; hingedGrillePivot: THREE.Group } {
  const group = new THREE.Group();
  const tunnelMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.08,
    color: 0xa2aab8,
    roughness: 0.9,
    metalness: 0.05,
  });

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

  // Swinging rusty hinged vent grille foreground left
  const hingedGrillePivot = new THREE.Group();
  hingedGrillePivot.position.set(-1.55, 0.25, 1.35);

  const rustMat = new THREE.MeshStandardMaterial({
    color: 0x5d4536,
    roughness: 0.62,
    metalness: 0.68,
  });
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.08), rustMat);
  frameTop.position.set(0.62, 0.9, 0);
  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.08), rustMat);
  frameBot.position.set(0.62, -0.9, 0);
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.85, 0.08), rustMat);
  frameL.position.set(0, 0, 0);
  const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.85, 0.08), rustMat);
  frameR.position.set(1.25, 0, 0);
  hingedGrillePivot.add(frameTop, frameBot, frameL, frameR);

  for (let i = -3; i <= 3; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.05), rustMat);
    louver.position.set(0.62, i * 0.22, 0);
    louver.rotation.x = 0.35;
    hingedGrillePivot.add(louver);
  }
  group.add(hingedGrillePivot);

  return { group, hingedGrillePivot };
}

/**
 * Beat 5 Derinkuyu-Style 3-Story Cutaway Vertical Utility Plumbing Shaft (Y = 0..20).
 */
export function buildVerticalPipeShaftGroup(
  stoneMap: THREE.CanvasTexture,
  stoneBump: THREE.CanvasTexture,
  steamTex: THREE.CanvasTexture,
): {
  group: THREE.Group;
  steamSprites: THREE.Sprite[];
  valveWheels: THREE.Mesh[];
} {
  const group = new THREE.Group();

  const shaftWallMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.07,
    color: 0xaab4c4,
    roughness: 0.9,
    metalness: 0.06,
  });
  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x3b4450,
    roughness: 0.44,
    metalness: 0.78,
  });
  const copperPipeMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a3c,
    roughness: 0.42,
    metalness: 0.72,
  });
  const valveRedMat = new THREE.MeshStandardMaterial({
    color: 0xd9483b,
    emissive: 0x5c1812,
    emissiveIntensity: 0.45,
    roughness: 0.38,
    metalness: 0.5,
  });

  // Tall cutaway masonry back wall & left/right brick cutaway flanks
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 26), shaftWallMat);
  backWall.position.set(0, 9.5, -2.1);
  group.add(backWall);

  const leftFlank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 26, 3.6), shaftWallMat);
  leftFlank.position.set(-2.95, 9.5, -0.5);
  group.add(leftFlank);

  const rightFlank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 26, 3.6), shaftWallMat);
  rightFlank.position.set(2.95, 9.5, -0.5);
  group.add(rightFlank);

  // Main thick cast-iron vertical plumbing pipes + flanged joints
  const pipeGeoMain = new THREE.CylinderGeometry(0.24, 0.24, 24, 14);
  const pipeGeoMed = new THREE.CylinderGeometry(0.14, 0.14, 24, 12);
  const flangeGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.14, 14);

  const mainPipe = new THREE.Mesh(pipeGeoMain, castIronMat);
  mainPipe.position.set(-0.55, 9.5, -0.75);
  group.add(mainPipe);

  const copperPipe = new THREE.Mesh(pipeGeoMed, copperPipeMat);
  copperPipe.position.set(0.75, 9.5, -0.95);
  group.add(copperPipe);

  const sidePipe = new THREE.Mesh(pipeGeoMed, castIronMat);
  sidePipe.position.set(-1.35, 9.5, -1.1);
  group.add(sidePipe);

  const valveWheels: THREE.Mesh[] = [];
  const steamSprites: THREE.Sprite[] = [];

  // 3 Story cutaway concrete floor slabs + glowing amber sconces + pressure valves + steam puffs
  const floorHeights = [3.6, 9.6, 15.6];
  floorHeights.forEach((fy, idx) => {
    const flange = new THREE.Mesh(flangeGeo, copperPipeMat);
    flange.position.set(-0.55, fy, -0.75);
    group.add(flange);

    // Concrete cutaway floor ledge on left & right framing the vertical shaft
    const slabL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 2.2), shaftWallMat);
    slabL.position.set(-2.05, fy, -0.8);
    const slabR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 2.2), shaftWallMat);
    slabR.position.set(2.05, fy, -0.8);
    group.add(slabL, slabR);

    // Glowing amber caged wall lamp on every floor
    const sconce = buildAmberWallSconce();
    sconce.position.set(idx % 2 === 0 ? -1.85 : 1.75, fy + 1.35, -1.55);
    group.add(sconce);

    // Red pressure valve wheel on copper pipe
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 16), valveRedMat);
    wheel.position.set(0.75, fy + 0.85, -0.68);
    group.add(wheel);
    valveWheels.push(wheel);

    // 3 cartoon rising steam puff sprites per valve
    for (let s = 0; s < 3; s++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: steamTex,
          color: 0xeef5fc,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        }),
      );
      sp.position.set(0.85 + s * 0.14, fy + 0.95 + s * 0.5, -0.45);
      sp.scale.set(0.85, 0.85, 1);
      group.add(sp);
      steamSprites.push(sp);
    }
  });

  return { group, steamSprites, valveWheels };
}

/**
 * Beat 6 Moonlit 3D Alcatraz Rooftop + Guard Watchtower Spotlights + Exterior Drainpipe.
 */
export function buildRooftopAndDrainpipeGroup(
  stoneMap: THREE.CanvasTexture,
  stoneBump: THREE.CanvasTexture,
): {
  group: THREE.Group;
  towerBeamL: THREE.Group;
  towerBeamR: THREE.Group;
  inflationPuffs: THREE.Sprite[];
} {
  const group = new THREE.Group();

  const roofMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.06,
    color: 0x7e94ad,
    roughness: 0.86,
    metalness: 0.08,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.45,
    metalness: 0.78,
  });
  const towerBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xfff6d6,
    emissive: 0xffeeb0,
    emissiveIntensity: 3.2,
  });

  // Rooftop concrete deck + stone parapet wall
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.8, 6.2), roofMat);
  deck.position.set(0, -2.15, -0.5);
  group.add(deck);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.72, 0.45), roofMat);
  parapet.position.set(0, -1.55, -2.9);
  group.add(parapet);

  // Open rooftop vent hatch the inmates climbed out of
  const hatchBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 1.3), ironMat);
  hatchBase.position.set(-1.4, -1.55, -0.6);
  const hatchLid = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 1.35), ironMat);
  hatchLid.position.set(-2.1, -1.05, -0.6);
  hatchLid.rotation.z = 1.15;
  group.add(hatchBase, hatchLid);

  // Exterior vertical drainpipe extending downward along the right prison wall for 24.5s swoop!
  const wallDrop = new THREE.Mesh(new THREE.BoxGeometry(7.8, 9.5, 2.2), roofMat);
  wallDrop.position.set(-0.6, -6.9, -1.5);
  group.add(wallDrop);

  const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 10.5, 12), ironMat);
  drainPipe.position.set(1.35, -6.2, -0.15);
  group.add(drainPipe);

  // Distant left & right guard watchtowers with sweeping volumetric spotlights
  const beamTex = createVolumetricBeamTexture();
  const makeWatchtower = (x: number, z: number): THREE.Group => {
    const tGroup = new THREE.Group();
    tGroup.position.set(x, -0.8, z);

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 3.6, 8), ironMat);
    legs.position.set(0, 0.4, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), ironMat);
    cabin.position.set(0, 2.4, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.55, 4), ironMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 3.08, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), towerBeaconMat);
    lamp.position.set(0, 2.4, 0.46);
    tGroup.add(legs, cabin, roof, lamp);

    const pivot = new THREE.Group();
    pivot.position.set(0, 2.4, 0.46);
    const coneGeo = new THREE.ConeGeometry(1.9, 13.5, 22, 1, true);
    coneGeo.translate(0, -6.75, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: 0xd9ecff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    pivot.add(new THREE.Mesh(coneGeo, coneMat));
    tGroup.add(pivot);
    group.add(tGroup);
    return pivot;
  };

  const towerBeamL = makeWatchtower(-2.9, -7.2);
  const towerBeamR = makeWatchtower(3.1, -8.5);

  // Comic inflation puff clouds around rooftop raincoat crafting
  const puffTex = createSoftGlowTexture('rgba(235, 244, 255, 0.85)', 'rgba(190, 215, 240, 0.25)');
  const inflationPuffs: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: puffTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    sp.position.set(-1.1 + i * 0.48, -0.75 + (i % 2) * 0.45, 0.75);
    sp.scale.set(0.9, 0.9, 1);
    group.add(sp);
    inflationPuffs.push(sp);
  }

  return { group, towerBeamL, towerBeamR, inflationPuffs };
}

/**
 * Composite multi-part 3D Alcatraz rocky island + gothic lighthouse + rotating searchlight rig.
 */
export function buildAlcatrazLighthouseGroup(): {
  group: THREE.Group;
  beamPivot: THREE.Group;
  beamMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x1a232e,
    roughness: 0.92,
    metalness: 0.05,
  });
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x333d4b,
    roughness: 0.8,
    metalness: 0.1,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1c232d,
    roughness: 0.38,
    metalness: 0.84,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfff2ba,
    emissiveIntensity: 3.8,
    roughness: 0.18,
    metalness: 0.1,
  });

  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), rockMat);
  mainRock.scale.set(2.15, 0.56, 1.15);
  mainRock.position.set(0, -0.5, 0);
  group.add(mainRock);

  // Iconic Alcatraz main cellhouse block silhouette beside the lighthouse
  const cellhouse = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 1.05), towerMat);
  cellhouse.position.set(-0.55, 0.52, -0.05);
  group.add(cellhouse);
  const waterTower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.6, 10), ironMat);
  waterTower.position.set(-1.95, 0.92, -0.15);
  group.add(waterTower);

  const sideRockL = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), rockMat);
  sideRockL.scale.set(1.5, 0.65, 1.0);
  sideRockL.position.set(-2.2, -0.65, 0.25);
  group.add(sideRockL);

  const sideRockR = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2, 1), rockMat);
  sideRockR.scale.set(1.3, 0.5, 0.9);
  sideRockR.position.set(2.1, -0.75, -0.2);
  group.add(sideRockR);

  const cellblock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.9), towerMat);
  cellblock.position.set(-1.35, 0.35, -0.1);
  group.add(cellblock);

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

  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10),
    beaconMat,
  );
  lantern.position.set(0.45, 3.04, 0);
  group.add(lantern);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.52, 10), ironMat);
  roof.position.set(0.45, 3.46, 0);
  group.add(roof);

  const beamPivot = new THREE.Group();
  beamPivot.position.set(0.45, 3.04, 0);

  const beamGeo = new THREE.ConeGeometry(2.6, 16.5, 28, 1, true);
  beamGeo.translate(0, -8.25, 0);
  beamGeo.rotateX(Math.PI / 2);

  const beamTex = createVolumetricBeamTexture();
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: 0xe6f4ff,
    transparent: true,
    opacity: 0.52,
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
 * Beat 7 Semi-Aerial Escape Route Map Elements:
 * Distant San Francisco skyline silhouette + animated glowing dashed red escape route + bobbing wooden oar (Beat 8).
 */
export function buildBayMapExtrasGroup(): {
  skylineGroup: THREE.Group;
  routeDashes: THREE.Mesh[];
  miniRaftMarker: THREE.Mesh;
  bobbingOarGroup: THREE.Group;
} {
  // 1. Distant San Francisco skyline silhouette across the bay (warm tiny city window dots)
  const skylineGroup = new THREE.Group();
  const bldgMat = new THREE.MeshStandardMaterial({
    color: 0x162233,
    roughness: 0.9,
    metalness: 0.1,
  });
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: 0x6b2824,
    roughness: 0.7,
    metalness: 0.3,
  });

  const heights = [1.4, 2.2, 1.7, 3.0, 2.5, 1.8, 2.8, 1.6, 2.1, 1.3];
  heights.forEach((h, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.65, h, 0.65), bldgMat);
    b.position.set(-3.4 + i * 0.78, h * 0.5 - 1.25, -14.5);
    skylineGroup.add(b);
  });

  // Iconic distant Golden Gate towers silhouette to the left
  for (const tx of [-5.2, -3.9]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.9, 0.16), bridgeMat);
    tower.position.set(tx, 0.2, -13.8);
    skylineGroup.add(tower);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.16), bridgeMat);
  deck.position.set(-4.55, -0.55, -13.8);
  skylineGroup.add(deck);

  // 2. Animated glowing dashed red escape route segments curving from Alcatraz toward SF skyline
  const dashMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    transparent: true,
    opacity: 0.95,
  });
  const routeDashes: THREE.Mesh[] = [];
  const dashCount = 16;
  for (let i = 0; i < dashCount; i++) {
    const p = i / (dashCount - 1);
    const x = 1.15 - p * 3.1 + Math.sin(p * Math.PI) * 1.1;
    const z = -8.2 + p * 8.6;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.42), dashMat);
    dash.position.set(x, -0.78, z);
    dash.rotation.y = -0.35 + p * 0.25;
    dash.visible = false;
    routeDashes.push(dash);
  }

  // Glowing pulsing raft locator beacon on the route map
  const miniRaftMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  miniRaftMarker.visible = false;

  // 3. Beat 8: Single bobbing 3D wooden oar floating on empty waves
  const bobbingOarGroup = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8d633c,
    roughness: 0.78,
    metalness: 0.05,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), woodMat);
  shaft.rotation.z = Math.PI / 2;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.34), woodMat);
  blade.position.set(1.15, 0, 0);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.24, 8), woodMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-1.12, 0, 0);
  bobbingOarGroup.add(shaft, blade, handle);
  bobbingOarGroup.visible = false;

  return { skylineGroup, routeDashes, miniRaftMarker, bobbingOarGroup };
}
