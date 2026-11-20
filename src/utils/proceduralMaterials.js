import * as THREE from 'three';

let cachedPaperUrl = null;
let cachedWalnutUrl = null;
let cachedPaperTexture = null;
let cachedWalnutTexture = null;

// Deterministic PRNG so procedural textures are reproducible across runs
function mulberry32(seed) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPaperCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = mulberry32(15301);
  ctx.fillStyle = '#f3ecdd';
  ctx.fillRect(0, 0, 160, 160);

  // Subtle cold-pressed paper tooth & fine handmade laid fibers
  for (let y = 0; y < 160; y += 2) {
    for (let x = 0; x < 160; x += 2) {
      const v = rand();
      if (v > 0.52) {
        ctx.fillStyle = `rgba(58, 42, 30, ${(v - 0.5) * 0.055})`;
        ctx.fillRect(x, y, 2, 2);
      } else if (v < 0.35) {
        ctx.fillStyle = `rgba(255, 252, 245, ${(0.35 - v) * 0.14})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  // Faint horizontal laid-paper chain lines
  ctx.strokeStyle = 'rgba(58, 42, 30, 0.025)';
  ctx.lineWidth = 1;
  for (let y = 8; y < 160; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(160, y);
    ctx.stroke();
  }

  return canvas;
}

function buildWalnutCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = mulberry32(15309);
  ctx.fillStyle = '#2d2118';
  ctx.fillRect(0, 0, 256, 256);

  // Anisotropic vertical wood grain streaks
  for (let i = 0; i < 240; i++) {
    const x = rand() * 256;
    const w = 1 + rand() * 3.5;
    const isLight = rand() > 0.45;
    ctx.fillStyle = isLight
      ? `rgba(196, 154, 108, ${0.03 + rand() * 0.06})`
      : `rgba(14, 9, 6, ${0.06 + rand() * 0.1})`;
    ctx.fillRect(x, 0, w, 256);
  }

  // Fine pore flecks
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const h = 4 + rand() * 18;
    ctx.fillStyle = 'rgba(12, 8, 5, 0.14)';
    ctx.fillRect(x, y, 1, h);
  }

  return canvas;
}

export function getPaperGrainDataUrl() {
  if (typeof document === 'undefined') return '';
  if (!cachedPaperUrl) {
    cachedPaperUrl = buildPaperCanvas().toDataURL('image/png');
  }
  return cachedPaperUrl;
}

export function getWalnutGrainDataUrl() {
  if (typeof document === 'undefined') return '';
  if (!cachedWalnutUrl) {
    cachedWalnutUrl = buildWalnutCanvas().toDataURL('image/png');
  }
  return cachedWalnutUrl;
}

export function getThreeDeckTextures() {
  if (typeof document === 'undefined') return { paperTexture: null, walnutTexture: null };
  if (!cachedPaperTexture) {
    cachedPaperTexture = new THREE.CanvasTexture(buildPaperCanvas());
    cachedPaperTexture.wrapS = THREE.RepeatWrapping;
    cachedPaperTexture.wrapT = THREE.RepeatWrapping;
    cachedPaperTexture.repeat.set(4, 18);
  }
  if (!cachedWalnutTexture) {
    cachedWalnutTexture = new THREE.CanvasTexture(buildWalnutCanvas());
    cachedWalnutTexture.wrapS = THREE.RepeatWrapping;
    cachedWalnutTexture.wrapT = THREE.RepeatWrapping;
    cachedWalnutTexture.repeat.set(2, 12);
  }
  return { paperTexture: cachedPaperTexture, walnutTexture: cachedWalnutTexture };
}
