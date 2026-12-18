import * as THREE from 'three';

/**
 * Generates a soft radial wisp texture for subtle dust motes, lantern halos, steam puffs,
 * sea mist wisps, and splash droplets.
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
 * Generates a feathered fan-shaped volumetric beam texture for additive flashlight cones,
 * rooftop watchtower beams, and Alcatraz lighthouse searchlight sweeps.
 */
export function createVolumetricBeamTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Soft triangular cone fading smoothly both lengthwise and at side edges
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.lineTo(w * 0.98, h);
  ctx.lineTo(w * 0.02, h);
  ctx.closePath();
  ctx.clip();

  const lenGrad = ctx.createLinearGradient(0, 0, 0, h);
  lenGrad.addColorStop(0, 'rgba(255, 248, 224, 0.92)');
  lenGrad.addColorStop(0.22, 'rgba(225, 240, 255, 0.54)');
  lenGrad.addColorStop(0.68, 'rgba(182, 214, 240, 0.16)');
  lenGrad.addColorStop(1, 'rgba(160, 200, 230, 0.0)');
  ctx.fillStyle = lenGrad;
  ctx.fillRect(0, 0, w, h);

  // Side-edge radial feather mask via destination-in
  ctx.globalCompositeOperation = 'destination-in';
  const sideGrad = ctx.createLinearGradient(0, 0, w, 0);
  sideGrad.addColorStop(0, 'rgba(255,255,255,0)');
  sideGrad.addColorStop(0.22, 'rgba(255,255,255,0.65)');
  sideGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  sideGrad.addColorStop(0.78, 'rgba(255,255,255,0.65)');
  sideGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-inked comic speech bubble CanvasTexture ('?' suspicious amber OR '✓' fooled emerald)
 * displayed cleanly above the illustrated guard.png in Beat 2.
 */
export function createComicBubbleTexture(
  kind: 'question' | 'check',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.fillStyle = kind === 'question' ? '#fef3c7' : '#dcfce7';
  ctx.strokeStyle = '#0e1015';
  ctx.lineWidth = 10;

  ctx.beginPath();
  ctx.roundRect(28, 24, 200, 168, 42);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(96, 188);
  ctx.lineTo(74, 236);
  ctx.lineTo(136, 188);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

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
